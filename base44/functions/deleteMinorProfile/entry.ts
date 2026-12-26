import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';

// Removes a kid-without-an-account profile and everything that was recorded for them:
// their votes, recipe ratings, member diets and allergy/sensitivity flags.
export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });
    if (!user.family_id) return Response.json({ error: 'Join a family first' }, { status: 400 });

    const body = await req.json().catch(() => ({}));
    const id = String(body.id || '').trim();
    if (!id) return Response.json({ error: 'A member is required' }, { status: 400 });

    const minor = await base44.asServiceRole.entities.MinorProfile.get(id).catch(() => null);
    if (!minor) return Response.json({ error: 'Member not found' }, { status: 404 });
    if (minor.family_id !== user.family_id) {
      return Response.json({ error: 'Not your family member' }, { status: 403 });
    }

    const scoped = { family_id: user.family_id };
    const namePattern = String(minor.name || '').trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

    // Votes, ratings and diets link by id; allergy flags store only the member's name.
    const cleanup = await Promise.all([
      base44.asServiceRole.entities.Reaction.deleteMany({ ...scoped, member_id: id }),
      base44.asServiceRole.entities.RecipeRating.deleteMany({ ...scoped, member_id: id }),
      base44.asServiceRole.entities.Diet.deleteMany({ ...scoped, member_id: id }),
      namePattern
        ? base44.asServiceRole.entities.AllergyFlag.deleteMany({
            ...scoped,
            member_name: { $regex: `^\\s*${namePattern}\\s*$`, $options: 'i' },
          })
        : Promise.resolve(null),
    ]);

    await base44.asServiceRole.entities.MinorProfile.delete(id);

    return Response.json({ removed: true, id, cleanup });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}