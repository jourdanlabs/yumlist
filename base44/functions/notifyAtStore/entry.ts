import { createClientFromRequest } from 'npm:@base44/sdk@0.8.49';
import { rateLimit } from '../../shared/rateLimit.ts';

const escapeHtml = (value) => String(value)
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;');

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
    const members = users.filter((u) => u.id !== user.id && u.email);
    if (members.length === 0) {
      return Response.json({ sent: 0, message: 'No other family members to notify.' });
    }

    const shopper = user.full_name || user.email;
    const shoppingLine = storeName
      ? `${shopper} is shopping at ${storeName} right now — reply with anything you need added to the cart.`
      : `${shopper} is at the store shopping right now — reply with anything you need added to the cart.`;

    let text = shoppingLine;
    if (storeUrl) text += `\n\nStore website: ${storeUrl}`;
    if (note) text += `\n\nNote from ${shopper}: ${note}`;

    const html = `<div style="font-family:Arial,Helvetica,sans-serif;color:#0a0a0a;font-size:15px;line-height:1.6">
  <p style="margin:0 0 12px"><strong>${escapeHtml(shopper)}</strong> is ${storeName ? `shopping at <strong>${escapeHtml(storeName)}</strong>` : 'at the store'} right now.</p>
  ${storeUrl ? `<p style="margin:0 0 12px"><a href="${escapeHtml(storeUrl)}" style="color:#14532d;font-weight:600">Visit ${escapeHtml(storeName || 'the store')} website</a></p>` : ''}
  <p style="margin:0;color:#14532d">Reply with anything you need added to the cart.</p>
  ${note ? `<p style="margin:12px 0 0;color:#14532d">Note from ${escapeHtml(shopper)}: ${escapeHtml(note)}</p>` : ''}
</div>`;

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
      // non-critical; email still goes out
    }

    let sent = 0;
    let failureCount = 0;
    for (const m of members) {
      try {
        await base44.asServiceRole.integrations.Core.SendEmail({
          to: m.email,
          subject: storeName ? `${shopper} is shopping at ${storeName}` : `${shopper} is at the store`,
          text,
          html,
        });
        sent++;
      } catch (e) {
        // Do not return email addresses — only count failures.
        failureCount++;
      }
    }

    return Response.json({ sent, failureCount });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}