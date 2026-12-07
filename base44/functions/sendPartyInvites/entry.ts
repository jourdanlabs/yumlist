import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_RECIPIENTS = 20;
const BATCH = 6;
// Ceiling on how many invites one family can send through the app per day.
const DAILY_LIMIT = 40;

// Invite links may only point at the app's own domains. Any other origin the
// caller sends is ignored, so this endpoint can't be used to mail links to a
// third-party site.
const APP_ORIGINS = ['https://yumlist.base44.app', 'https://fampan.com', 'https://www.fampan.com'];

function resolveInviteOrigin(serverAppUrl, requestedUrl) {
  const candidates = [serverAppUrl, requestedUrl];
  for (const raw of candidates) {
    try {
      const origin = new URL(String(raw || '')).origin;
      if (APP_ORIGINS.includes(origin)) return origin;
    } catch (e) {
      // not a URL - try the next candidate
    }
  }
  return APP_ORIGINS[0];
}

// Event names and host names are written by the host but rendered inside the
// app's branded invite email, so strip links, addresses and markup and cap the
// length. Otherwise an invite could be used to mail phishing copy from our domain.
function safeLabel(value, fallback) {
  const cleaned = String(value || '')
    .replace(/https?:\/\//gi, '')
    .replace(/www\./gi, '')
    .replace(/[<>@]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 80);
  return cleaned || fallback;
}

// A family member asks their guests by email. Only that family's own party can
// be invited to, and the app only mails addresses that belong to a registered
// app user: free-form addresses are never used as a recipient, so this endpoint
// can't be used to relay unsolicited mail from our domain. Hosts reach guests
// who aren't on YumList from their own email app with the invite link.
// Delivery problems are reported as counts.
export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user || !user.family_id) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json().catch(() => ({}));
    const eventId = String(body.event_id || '');
    if (!eventId) return Response.json({ error: 'Missing event' }, { status: 400 });

    const typed = Array.from(new Set(
      (Array.isArray(body.emails) ? body.emails : [])
        .map((e) => String(e || '').trim().toLowerCase())
        .filter((e) => EMAIL_RE.test(e))
    )).slice(0, MAX_RECIPIENTS);

    // Users picked from the in-app search are addressed by id; their email is
    // resolved here so addresses never reach the browser.
    const userIds = Array.from(new Set(
      (Array.isArray(body.user_ids) ? body.user_ids : [])
        .map((id) => String(id || '').trim())
        .filter(Boolean)
    )).slice(0, MAX_RECIPIENTS);

    let pickedEmails = [];
    let matchedTyped = [];
    if (userIds.length > 0) {
      const wanted = new Set(userIds);
      const found = await base44.asServiceRole.entities.User
        .list('-created_date', 500)
        .catch(() => []);
      const list = Array.isArray(found) ? found : (found.items || []);
      pickedEmails = list
        .filter((u) => wanted.has(u.id))
        .map((u) => String(u.email || '').trim().toLowerCase());
    }

    // Typed addresses are only mailed when they belong to a registered app user.
    // Anything else is reported back as skipped so the host can invite them from
    // their own email app instead.
    if (typed.length > 0) {
      const found = await base44.asServiceRole.entities.User
        .filter({ email: { $in: typed } })
        .catch(() => []);
      const list = Array.isArray(found) ? found : (found.items || []);
      const known = new Set(list.map((u) => String(u.email || '').trim().toLowerCase()));
      matchedTyped = typed.filter((e) => known.has(e));
    }

    const emails = Array.from(new Set([...pickedEmails, ...matchedTyped]))
      .filter((e) => EMAIL_RE.test(e))
      .slice(0, MAX_RECIPIENTS);
    const skipped = typed.filter((e) => !emails.includes(e)).length;
    if (emails.length === 0) {
      return Response.json({ sent: 0, failed: 0, skipped: typed.length });
    }

    const event = await base44.entities.PartyEvent
      .get(eventId)
      .catch((e) => (e.status === 404 ? null : Promise.reject(e)));
    if (!event || event.family_id !== user.family_id || !event.invite_token) {
      return Response.json({ error: 'Not found' }, { status: 404 });
    }

    // Abuse guard: each family gets a daily ceiling on invites sent through the
    // app, and every recipient is recorded for abuse review. Without this the
    // endpoint could be used as a relay for unsolicited mail to arbitrary
    // addresses.
    const dayStart = new Date();
    dayStart.setHours(0, 0, 0, 0);
    const sentToday = await base44.asServiceRole.entities.InviteSendLog
      .filter({ family_id: user.family_id, created_date: { $gte: dayStart.toISOString() } });
    const usedToday = Array.isArray(sentToday) ? sentToday.length : 0;
    if (usedToday >= DAILY_LIMIT) {
      return Response.json(
        { error: 'Daily invite limit reached. Send the rest from your own email app.' },
        { status: 429 }
      );
    }
    const recipients = emails.slice(0, Math.min(MAX_RECIPIENTS, DAILY_LIMIT - usedToday));

    await base44.asServiceRole.entities.InviteSendLog.bulkCreate(
      recipients.map((to) => ({ family_id: user.family_id, event_id: eventId, recipient: to }))
    );

    const origin = resolveInviteOrigin(
      req.headers.get('x-base44-app-url'),
      body.app_url
    );
    const inviteUrl = `${origin}/party-invite/${event.invite_token}`;
    const dateLabel = event.event_date
      ? new Date(`${event.event_date}T00:00:00`).toLocaleDateString('en-US', {
          weekday: 'long', month: 'long', day: 'numeric',
        })
      : 'Soon';

    let sent = 0;
    let failed = 0;

    for (let i = 0; i < recipients.length; i += BATCH) {
      const batch = recipients.slice(i, i + BATCH);
      const settled = await Promise.allSettled(batch.map((to) =>
        base44.asServiceRole.integrations.Core.SendEmail({
          to,
          template_name: 'PartyInvite',
          variables: {
            event_name: safeLabel(event.name, 'our party'),
            event_date: dateLabel,
            host_name: safeLabel(user.full_name, 'Your host'),
            invite_url: inviteUrl,
          },
          category: 'marketing',
        })
      ));
      settled.forEach((res) => {
        if (res.status === 'fulfilled' && res.value && res.value.success === false) failed++;
        else if (res.status === 'fulfilled') sent++;
        else failed++;
      });
    }

    return Response.json({ sent, failed, skipped });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}