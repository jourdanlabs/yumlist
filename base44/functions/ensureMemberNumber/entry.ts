import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';

// Unique 6-digit member number, used to identify a person in exports
async function makeMemberNumber(base44) {
  for (let attempt = 0; attempt < 20; attempt++) {
    const bytes = new Uint32Array(1);
    crypto.getRandomValues(bytes);
    const candidate = 100000 + (bytes[0] % 900000);
    const existing = await base44.asServiceRole.entities.User.filter({ member_number: candidate }, '-created_date', 1);
    if (!existing.length) return candidate;
  }
  throw new Error('Could not generate a member number');
}

export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    if (user.member_number) return Response.json({ member_number: user.member_number });

    const member_number = await makeMemberNumber(base44);
    await base44.asServiceRole.entities.User.update(user.id, { member_number });
    return Response.json({ member_number });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}