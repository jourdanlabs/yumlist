import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';

// Best-effort cooldown so one account cannot hammer the transfer.
const COOLDOWN_MS = 30_000;
const lastRun = new Map();

const MAX_RECORDS = 500;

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

    const myName = user.display_name || user.full_name || user.email || 'Family member';
    const myNames = [user.display_name, user.full_name].filter(Boolean).map((n) => String(n).trim().toLowerCase());
    const mine = { family_id: user.family_id, created_by_id: user.id };

    const [myReactions, myRatings, myRecipes, myFlags, targetReactions, targetRatings, targetRecipes, targetFlags] = await Promise.all([
      base44.asServiceRole.entities.Reaction.filter(mine),
      base44.asServiceRole.entities.RecipeRating.filter(mine),
      base44.asServiceRole.entities.Recipe.filter(mine),
      base44.asServiceRole.entities.AllergyFlag.filter({ family_id: user.family_id }),
      base44.asServiceRole.entities.Reaction.filter({ family_id: target.id }),
      base44.asServiceRole.entities.RecipeRating.filter({ family_id: target.id }),
      base44.asServiceRole.entities.Recipe.filter({ family_id: target.id }),
      base44.asServiceRole.entities.AllergyFlag.filter({ family_id: target.id }),
    ]);

    // Only the caller's own votes, not the ones they cast for a kid without an account.
    const ownReactions = (myReactions || []).filter((r) => !r.member_id).slice(0, MAX_RECORDS);
    const ownRatings = (myRatings || []).filter((r) => !r.member_id).slice(0, MAX_RECORDS);
    const ownRecipes = (myRecipes || []).slice(0, MAX_RECORDS);

    const isMineInTarget = (r) =>
      r.created_by_id === user.id || r.member_id === user.id || r.member_name === myName;

    const takenReactions = new Set(
      (targetReactions || []).filter(isMineInTarget).map((r) => `${r.target_type}:${r.target_id}`)
    );
    const takenRatings = new Set(
      (targetRatings || []).filter(isMineInTarget).map((r) => r.recipe_id)
    );
    const takenRecipes = new Set(
      (targetRecipes || []).map((r) => String(r.title || '').trim().toLowerCase())
    );

    const reactionCopies = ownReactions
      .filter((r) => !takenReactions.has(`${r.target_type}:${r.target_id}`))
      .map((r) => ({
        target_type: r.target_type,
        target_id: r.target_id,
        reaction: r.reaction,
        family_id: target.id,
        member_id: user.id,
        member_name: myName,
      }));

    const ratingCopies = ownRatings
      .filter((r) => !takenRatings.has(r.recipe_id))
      .map((r) => ({
        family_id: target.id,
        recipe_id: r.recipe_id,
        recipe_title: r.recipe_title,
        rating: r.rating,
        member_id: user.id,
        member_name: myName,
      }));

    // Allergies and sensitivities that belong to the caller: flagged by them, or not
    // attributed to anyone else in the family.
    const ownFlags = (myFlags || [])
      .filter((f) => !f.member_name || myNames.includes(String(f.member_name).trim().toLowerCase()))
      .slice(0, MAX_RECORDS);

    const flagKey = (f) =>
      `${String(f.item_name || '').trim().toLowerCase()}|${f.flag_type}|${String(f.member_name || '').trim().toLowerCase()}`;
    const takenFlags = new Set((targetFlags || []).map(flagKey));

    const flagCopies = ownFlags
      .filter((f) => !takenFlags.has(flagKey(f)))
      .map((f) => ({
        family_id: target.id,
        item_name: f.item_name,
        flag_type: f.flag_type,
        severity: f.severity || 'moderate',
        member_name: f.member_name || '',
        notes: f.notes || '',
      }));

    const recipeCopies = ownRecipes
      .filter((r) => !takenRecipes.has(String(r.title || '').trim().toLowerCase()))
      .map((r) => ({
        title: r.title,
        ingredients: r.ingredients || [],
        instructions: r.instructions || '',
        image_url: r.image_url || '',
        source: r.source || '',
        family_id: target.id,
      }));

    if (reactionCopies.length) await base44.asServiceRole.entities.Reaction.bulkCreate(reactionCopies);
    if (ratingCopies.length) await base44.asServiceRole.entities.RecipeRating.bulkCreate(ratingCopies);
    if (flagCopies.length) await base44.asServiceRole.entities.AllergyFlag.bulkCreate(flagCopies);
    if (recipeCopies.length) await base44.asServiceRole.entities.Recipe.bulkCreate(recipeCopies);

    if (removeFromCurrent) {
      const ids = (records) => records.map((r) => r.id);
      if (ownReactions.length) {
        await base44.asServiceRole.entities.Reaction.deleteMany({ id: { $in: ids(ownReactions) } });
      }
      if (ownRatings.length) {
        await base44.asServiceRole.entities.RecipeRating.deleteMany({ id: { $in: ids(ownRatings) } });
      }
      if (ownFlags.length) {
        await base44.asServiceRole.entities.AllergyFlag.deleteMany({ id: { $in: ids(ownFlags) } });
      }
      if (ownRecipes.length) {
        await base44.asServiceRole.entities.Recipe.deleteMany({ id: { $in: ids(ownRecipes) } });
      }
    }

    return Response.json({
      family_name: target.name || 'the other family',
      reactions: reactionCopies.length,
      ratings: ratingCopies.length,
      recipes: recipeCopies.length,
      flags: flagCopies.length,
      removed: removeFromCurrent,
    });
  } catch (error) {
    if (error.status === 429) {
      const { headers } = error.originalError?.response ?? error.response ?? error;
      return Response.json({ error: error.message }, { status: 429, headers: { 'Retry-After': headers?.get?.('retry-after') ?? '60' } });
    }
    return Response.json({ error: error.message }, { status: 500 });
  }
}