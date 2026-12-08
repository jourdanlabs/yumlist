import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';

const MINOR_RANGES = ['under_13', '13_15', '16_17'];

// Unique 6-digit member number, shared with real accounts so exports never repeat a number
async function makeMemberNumber(base44) {
  for (let attempt = 0; attempt < 20; attempt++) {
    const bytes = new Uint32Array(1);
    crypto.getRandomValues(bytes);
    const candidate = 100000 + (bytes[0] % 900000);
    const [users, minors] = await Promise.all([
      base44.asServiceRole.entities.User.filter({ member_number: candidate }, '-created_date', 1),
      base44.asServiceRole.entities.MinorProfile.filter({ member_number: candidate }, '-created_date', 1)
    ]);
    if (!users.length && !minors.length) return candidate;
  }
  throw new Error('Could not generate a member number');
}

export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (!user.family_id) return Response.json({ error: 'Join a family first' }, { status: 400 });

    const body = await req.json().catch(() => ({}));
    const name = String(body.name || '').trim().slice(0, 40);
    if (!name) return Response.json({ error: 'A name is required' }, { status: 400 });
    const age_range = MINOR_RANGES.includes(body.age_range) ? body.age_range : 'under_13';

    const member_number = await makeMemberNumber(base44);
    const minor = await base44.asServiceRole.entities.MinorProfile.create({
      family_id: user.family_id,
      name,
      age_range,
      member_number,
      added_by_name: user.display_name || user.full_name || user.email
    });
    return Response.json(minor);
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}