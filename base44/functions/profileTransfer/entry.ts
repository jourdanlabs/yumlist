import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';
import { copyTastes, resolveFamilyOwner } from '../../shared/profileTransfer.ts';
import { rateLimit } from '../../shared/rateLimit.ts';

// Moves a whole profile to another family, with the destination family owner
// approving the move first.
//   action: 'list'    -> my pending request(s) and the requests waiting for me
//   action: 'request' -> ask another family (by invite code) to take me in
//   action: 'cancel'  -> withdraw my pending request
//   action: 'decide'  -> the destination owner approves or declines
export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json().catch(() => ({}));
    const action = String(body.action || 'list');
    const myFamilyId = user.family_id || user?.data?.family_id || '';
    const myName = user.display_name || user.full_name || user.email || 'A family member';

    if (action === 'request') {
      if (!myFamilyId) return Response.json({ error: 'You need to be in a family first' }, { status: 400 });
      if (rateLimit(`profile-transfer:${user.id}`, 10, 60_000)) {
        return Response.json({ error: 'Too many requests. Try again in a minute.' }, { status: 429 });
      }

      const code = String(body.invite_code || '').trim().toUpperCase();
      if (!code) return Response.json({ error: "Enter the other family's invite code" }, { status: 400 });

      const families = await base44.asServiceRole.entities.Family.filter({ invite_code: code });
      if (!families.length) return Response.json({ error: 'No family matches that invite code' }, { status: 404 });
      const target = families[0];
      if (target.id === myFamilyId) return Response.json({ error: 'That is already your family' }, { status: 400 });

      const ownerId = await resolveFamilyOwner(base44, target);
      if (!ownerId) {
        return Response.json({ error: 'That family has no member who can approve a move yet' }, { status: 400 });
      }

      const open = await base44.asServiceRole.entities.ProfileTransferRequest.filter({
        requester_id: user.id,
        status: 'pending',
      });
      if (open.length) {
        return Response.json({ error: 'You already have a move waiting for approval' }, { status: 400 });
      }

      const current = await base44.asServiceRole.entities.Family.get(myFamilyId).catch(() => null);

      await base44.asServiceRole.entities.ProfileTransferRequest.create({
        from_family_id: myFamilyId,
        from_family_name: current?.name || '',
        to_family_id: target.id,
        to_family_name: target.name || '',
        requester_id: user.id,
        requester_name: myName,
        owner_id: ownerId,
        status: 'pending',
      });

      return Response.json({ ok: true, family_name: target.name || 'the other family' });
    }

    if (action === 'cancel') {
      const requestId = String(body.request_id || '');
      if (!requestId) return Response.json({ error: 'Missing request' }, { status: 400 });
      const record = await base44.asServiceRole.entities.ProfileTransferRequest.get(requestId).catch((e) => (e.status === 404 ? null : Promise.reject(e)));
      if (!record) return Response.json({ error: 'That request no longer exists' }, { status: 404 });
      if (record.requester_id !== user.id) {
        return Response.json({ error: 'You can only cancel your own request' }, { status: 403 });
      }
      await base44.asServiceRole.entities.ProfileTransferRequest.delete(requestId);
      return Response.json({ ok: true });
    }

    if (action === 'decide') {
      const requestId = String(body.request_id || '');
      const decision = String(body.decision || '');
      if (!requestId) return Response.json({ error: 'Missing request' }, { status: 400 });
      if (!['approve', 'decline'].includes(decision)) {
        return Response.json({ error: 'Choose approve or decline' }, { status: 400 });
      }

      const record = await base44.asServiceRole.entities.ProfileTransferRequest.get(requestId).catch((e) => (e.status === 404 ? null : Promise.reject(e)));
      if (!record) return Response.json({ error: 'That request no longer exists' }, { status: 404 });
      if (record.owner_id !== user.id && user.role !== 'admin') {
        return Response.json({ error: 'Only the family owner can answer this request' }, { status: 403 });
      }
      if (record.status !== 'pending') {
        return Response.json({ error: 'That request was already answered' }, { status: 400 });
      }

      if (decision === 'decline') {
        await base44.asServiceRole.entities.ProfileTransferRequest.update(requestId, {
          status: 'declined',
          decided_by_name: myName,
        });
        return Response.json({ ok: true, status: 'declined' });
      }

      const target = await base44.asServiceRole.entities.Family.get(record.to_family_id).catch((e) => (e.status === 404 ? null : Promise.reject(e)));
      if (!target) return Response.json({ error: 'That family no longer exists' }, { status: 404 });

      const requester = await base44.asServiceRole.entities.User.get(record.requester_id).catch((e) => (e.status === 404 ? null : Promise.reject(e)));
      if (!requester) return Response.json({ error: 'That member no longer has an account' }, { status: 404 });
      if (requester.family_id !== record.from_family_id) {
        return Response.json({ error: 'That member is no longer in the family that asked to move' }, { status: 400 });
      }

      // Move the member's tastes into the new family, then switch their membership.
      const counts = await copyTastes(base44, requester, target, true);
      await base44.asServiceRole.entities.User.update(requester.id, {
        family_id: target.id,
        family_name: target.name || '',
      });
      await base44.asServiceRole.entities.ProfileTransferRequest.update(requestId, {
        status: 'approved',
        decided_by_name: myName,
      });

      return Response.json({ ok: true, status: 'approved', ...counts });
    }

    // Default: list my request and the ones waiting for me to answer.
    const mine = await base44.asServiceRole.entities.ProfileTransferRequest.filter(
      { requester_id: user.id },
      '-created_date',
      5
    );
    const awaitingMe = await base44.asServiceRole.entities.ProfileTransferRequest.filter(
      { owner_id: user.id, status: 'pending' },
      '-created_date',
      20
    );

    return Response.json({
      mine: (mine || [])
        .filter((r) => r.status === 'pending' || r.status === 'declined')
        .map((r) => ({
          id: r.id,
          to_family_name: r.to_family_name || 'the other family',
          status: r.status,
          decided_by_name: r.decided_by_name || '',
        })),
      awaiting_me: (awaitingMe || []).map((r) => ({
        id: r.id,
        requester_name: r.requester_name || 'A member',
        from_family_name: r.from_family_name || 'another family',
      })),
    });
  } catch (error) {
    if (error.status === 429) {
      const { headers } = error.originalError?.response ?? error.response ?? error;
      return Response.json({ error: error.message }, { status: 429, headers: { 'Retry-After': headers?.get?.('retry-after') ?? '60' } });
    }
    return Response.json({ error: error.message }, { status: 500 });
  }
}