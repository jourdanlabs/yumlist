import { createClientFromRequest } from 'npm:@base44/sdk@0.8.49';
import { rateLimit } from '../../shared/rateLimit.ts';

export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch(() => null);
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (!user.family_id) return Response.json({ error: 'No family' }, { status: 400 });

    // One "I'm at the store" alert per family every 10 minutes.
    if (rateLimit(`store:${user.family_id}`, 1, 10 * 60 * 1000)) {
      return Response.json({ error: 'A store alert was just sent. Please wait a few minutes.' }, { status: 429 });
    }

    const body = await req.json().catch(() => ({}));
    const note = (body.note || '').toString().slice(0, 280);
    const storeName = (body.store_name || '').toString().trim().slice(0, 80);
    const rawUrl = (body.store_url || '').toString().trim().slice(0, 300);
    // Only plain web links are accepted, so a notification can never carry a script URL.
    const storeUrl = /^https?:\/\/[^\s]+$/i.test(rawUrl) ? rawUrl : '';

    const users = await base44.asServiceRole.entities.User.filter({ family_id: user.family_id });
    const members = users.filter((u) => u.id !== user.id);
    if (members.length === 0) {
      return Response.json({ sent: 0, message: 'No other family members to notify.' });
    }

    const shopper = user.full_name || user.email;

    // Persist an in-app notice so it surfaces in the notifications bell.
    try {
      await base44.asServiceRole.entities.StoreNotice.create({
        family_id: user.family_id,
        note,
        store_name: storeName,
        store_url: storeUrl,
        shopper_name: shopper,
        shopper_id: user.id,
      });
    } catch (e) {
      // non-critical
    }

    // Push a notification to every other family member's phone.
    const title = storeName ? `${shopper} is shopping at ${storeName}` : `${shopper} is at the store`;
    let content = storeName
      ? `${shopper} is shopping at ${storeName} right now.`
      : `${shopper} is at the store right now.`;
    content += ' Tap to add anything you need to the list.';
    if (note) content += ` Note from ${shopper}: ${note}`;

    let sent = 0;
    let failureCount = 0;
    for (const m of members) {
      try {
        await base44.asServiceRole.integrations.Core.SendPushNotification({
          user_id: m.id,
          title,
          content,
          action_url: '/shopping-list',
        });
        sent++;
      } catch (e) {
        failureCount++;
      }
    }

    // Email the same alert to every family member who has an address.
    let emailed = 0;
    let emailFailures = 0;
    for (const m of members) {
      if (!m.email) continue;
      try {
        await base44.asServiceRole.integrations.Core.SendEmail({
          to: m.email,
          subject: title,
          body: content,
          category: 'transactional',
        });
        emailed++;
      } catch (e) {
        emailFailures++;
      }
    }

    return Response.json({ sent, failureCount, emailed, emailFailures, members: members.length });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}