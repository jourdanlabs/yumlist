import { createClientFromRequest } from 'npm:@base44/sdk@0.8.49';
import { secrets } from 'base44:runtime';

// The scheduler credential lives only in the app's environment secrets and is
// read inside the handler. The scheduled workflow never carries it: the step
// runs as an app admin, which the second branch below accepts.
const SECRET_NAME = 'PANTRY_SCHEDULER_SECRET';

// SHA-256 of the value that used to be written into the workflow file. That
// value is public now, so it must never authorize a run again, even if the
// secret has not been rotated yet. Only the digest is stored here.
const REVOKED_SECRET_SHA256 = '9af42b96a94a6a00007a29cb934a20ef598ece18c4b69c89ad1bee1eb2c77cd9';

const sha256 = async (value) =>
  new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value)));

const toHex = (bytes) => Array.from(bytes).map((b) => b.toString(16).padStart(2, '0')).join('');

const digestsMatch = (a, b) => {
  if (!a || !b || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
};

const readSchedulerSecret = () => {
  try {
    const value = secrets.get(SECRET_NAME);
    return typeof value === 'string' ? value.trim() : '';
  } catch {
    return '';
  }
};

export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const body = await req.json().catch(() => ({}));

    // Verify the caller before any data access: a caller presenting the
    // scheduler secret, or an authenticated admin (the scheduled workflow).
    const provided = typeof body.secret === 'string' ? body.secret.trim() : '';

    if (provided) {
      const providedDigest = await sha256(provided);
      // The previously leaked value is refused outright.
      if (toHex(providedDigest) === REVOKED_SECRET_SHA256) {
        return Response.json({ error: 'Unauthorized' }, { status: 401 });
      }
      const expected = readSchedulerSecret();
      // Fail closed when the secret is missing or empty: nothing to verify against.
      if (!expected) {
        return Response.json({ error: 'Scheduler credentials are not configured' }, { status: 500 });
      }
      if (!digestsMatch(providedDigest, await sha256(expected))) {
        return Response.json({ error: 'Unauthorized' }, { status: 401 });
      }
    } else {
      const user = await base44.auth
        .me()
        .catch((e) => (e && e.status === 401 ? null : Promise.reject(e)));
      if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
      if (user.role !== 'admin') return Response.json({ error: 'Forbidden' }, { status: 403 });
    }

    // Bound days_ahead to a safe range so it can't be inflated to match everything.
    const daysAhead = Math.min(Math.max(Number(body.days_ahead ?? 3) || 3, 1), 30);

    // Service role: scheduled run has no user context.
    const items = await base44.asServiceRole.entities.GroceryItem.list('-created_date', 500);

    const now = new Date(); now.setHours(0, 0, 0, 0);
    const horizon = new Date(now); horizon.setDate(horizon.getDate() + daysAhead);

    const expiring = items.filter((i) => {
      if (!i.expiration_date) return false;
      const d = new Date(i.expiration_date + 'T00:00:00');
      return d >= now && d <= horizon;
    });

    if (expiring.length === 0) {
      return Response.json({ sent: 0, message: 'No items expiring soon.' });
    }

    // Group expiring items by family.
    const byFamily = {};
    for (const it of expiring) {
      const fid = it.family_id || 'unknown';
      (byFamily[fid] = byFamily[fid] || []).push(it);
    }

    // Load family members and group by family_id.
    const users = await base44.asServiceRole.entities.User.list('-created_date', 500);
    const usersByFamily = {};
    for (const u of users) {
      const fid = u.family_id || 'unknown';
      (usersByFamily[fid] = usersByFamily[fid] || []).push(u);
    }

    let sent = 0;
    let failureCount = 0;

    for (const [fid, list] of Object.entries(byFamily)) {
      const members = usersByFamily[fid] || [];
      if (members.length === 0) continue;

      const lines = [
        'These pantry items are expiring soon — use them up or add replacements to your shopping list:',
        '',
      ];
      for (const it of list) {
        const d = new Date(it.expiration_date + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
        lines.push(`• ${it.name}${it.brand ? ` (${it.brand})` : ''} — expires ${d} (qty ${it.quantity ?? 1} ${it.unit || 'units'})`);
      }
      const text = lines.join('\n');

      for (const m of members) {
        if (!m.email) continue;
        try {
          await base44.asServiceRole.integrations.Core.SendEmail({
            to: m.email,
            subject: 'Pantry items expiring soon',
            body: text,
          });
          sent++;
        } catch (e) {
          // Do not return email addresses — only count failures.
          failureCount++;
        }
      }
    }

    return Response.json({ sent, expiringCount: expiring.length, failureCount });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}