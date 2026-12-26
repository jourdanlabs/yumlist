import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';

// Lists the members of the caller's own family. The built-in User entity only
// lets app admins read other users, so a regular member cannot see the rest of
// their family through the client. Only display fields come back, never email.
export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (!user.family_id) return Response.json({ members: [] });

    const res = await base44.asServiceRole.entities.User.filter({ family_id: user.family_id });
    const list = Array.isArray(res) ? res : (res.items || []);

    const members = list
      .sort((a, b) => String(a.created_date || '').localeCompare(String(b.created_date || '')))
      .map((u) => ({
        id: u.id,
        full_name: u.full_name || '',
        display_name: u.display_name || '',
        family_role: u.family_role || '',
        member_number: u.member_number ?? null,
        age_range: u.age_range || '',
        parent_age_range: u.parent_age_range || '',
      }));

    return Response.json({ members });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}