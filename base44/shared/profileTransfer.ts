// Shared logic for carrying a member's tastes into another family.
// Used by transferTastes (copy/move tastes) and profileTransfer (full profile move).

const MAX_RECORDS = 500;

// Copies (or moves) the caller's likes, dislikes, ratings, allergy flags and
// recipes into the target family. Returns counts for the caller.
export async function copyTastes(base44, user, target, removeFromCurrent) {
  const myName = user.display_name || user.full_name || user.email || 'Family member';
  const myNames = [user.display_name, user.full_name]
    .filter(Boolean)
    .map((n) => String(n).trim().toLowerCase());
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
  const takenRatings = new Set((targetRatings || []).filter(isMineInTarget).map((r) => r.recipe_id));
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

  return {
    family_name: target.name || 'the other family',
    reactions: reactionCopies.length,
    ratings: ratingCopies.length,
    recipes: recipeCopies.length,
    flags: flagCopies.length,
    removed: removeFromCurrent === true,
  };
}

// The family owner is the member who created the family, or, when the family
// was created for them, the member who joined first.
export async function resolveFamilyOwner(base44, family) {
  if (!family) return null;
  const creatorId = family.created_by_id;
  if (creatorId && !String(creatorId).startsWith('service')) {
    const creator = await base44.asServiceRole.entities.User.get(creatorId).catch(() => null);
    if (creator && creator.family_id === family.id) return creator.id;
  }
  const first = await base44.asServiceRole.entities.User.filter({ family_id: family.id }, 'created_date', 1);
  return first && first.length ? first[0].id : null;
}