import { createClientFromRequest } from 'npm:@base44/sdk@0.8.49';

// Cryptographically secure invite code: 8 chars from a 32-symbol alphabet
// (~40 bits of entropy) drawn from crypto.getRandomValues, not Math.random.
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
function makeInviteCode() {
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);
  let code = '';
  for (let i = 0; i < 8; i++) {
    code += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
  }
  return code;
}

// Unique 6-digit family number, used to identify a family in exports
async function makeFamilyNumber(base44) {
  for (let attempt = 0; attempt < 20; attempt++) {
    const bytes = new Uint32Array(1);
    crypto.getRandomValues(bytes);
    const candidate = 100000 + (bytes[0] % 900000);
    const existing = await base44.asServiceRole.entities.Family.filter({ family_number: candidate }, '-created_date', 1);
    if (!existing.length) return candidate;
  }
  throw new Error('Could not generate a family number');
}

export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch(() => null);
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (user.family_id) return Response.json({ error: 'You already belong to a family' }, { status: 400 });

    const body = await req.json().catch(() => ({}));
    const name = String(body.name || '').trim().slice(0, 60);
    if (!name) return Response.json({ error: 'Family name is required' }, { status: 400 });

    const family_number = await makeFamilyNumber(base44);
    const fam = await base44.asServiceRole.entities.Family.create({ name, invite_code: makeInviteCode(), family_number });
    await base44.asServiceRole.entities.User.update(user.id, {
      family_id: fam.id,
      family_name: fam.name
    });
    return Response.json({ id: fam.id, name: fam.name, family_number: fam.family_number });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}