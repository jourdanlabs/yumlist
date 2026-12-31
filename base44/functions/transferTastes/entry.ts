import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { copyTastes } from '../../shared/profileTransfer.ts';

// Best-effort cooldown so one account cannot hammer the transfer.
const COOLDOWN_MS = 30_000;
const lastRun = new Map();

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (!user.family_id) return Response.json({ error: 'You need to be in a family first' }, { status: 400 });

    const body = await req.json().catch(() => ({}));
    const code = String(body.invite_code || '').trim().toUpperCase();
    const removeFromCurrent = body.remove_from_current === true;
    if (!code) return Response.json({ error: "Enter the other family's invite code" }, { status: 400 });

    const now = Date.now();
    if (now - (lastRun.get(user.id) || 0) < COOLDOWN_MS) {
      return Response.json({ error: 'Give it a moment, then try again' }, { status: 429 });
    }

    const families = await base44.asServiceRole.entities.Family.filter({ invite_code: code });
    if (!families.length) return Response.json({ error: 'No family matches that invite code' }, { status: 404 });
    const target = families[0];
    if (target.id === user.family_id) {
      return Response.json({ error: 'That is already your family' }, { status: 400 });
    }
    lastRun.set(user.id, now);

    const result = await copyTastes(base44, user, target, removeFromCurrent);
    return Response.json(result);
  } catch (error) {
    if (error.status === 429) {
      const { headers } = error.originalError?.response ?? error.response ?? error;
      return Response.json({ error: error.message }, { status: 429, headers: { 'Retry-After': headers?.get?.('retry-after') ?? '60' } });
    }
    return Response.json({ error: error.message }, { status: 500 });
  }
}