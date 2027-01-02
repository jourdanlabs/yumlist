import { createClientFromRequest } from 'npm:@base44/sdk@0.8.49';

export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch((e) => (e.status === 401 ? null : Promise.reject(e)));
    if (!user || !user.family_id) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json().catch(() => ({}));
    const recipeId = typeof body.recipe_id === 'string' ? body.recipe_id : '';
    const toFamilyId = typeof body.to_family_id === 'string' ? body.to_family_id : '';
    if (!toFamilyId) {
      return Response.json({ error: 'to_family_id is required' }, { status: 400 });
    }
    if (toFamilyId === user.family_id) {
      return Response.json({ error: 'Pick a different family' }, { status: 400 });
    }

    const str = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
    const sentRecipe = body.recipe && typeof body.recipe === 'object' ? body.recipe : null;

    // Either an existing recipe of the sender's own collection, or a recipe found online
    // that goes straight to the other family without being saved locally.
    let recipe = null;
    if (recipeId) {
      recipe = await base44.entities.Recipe.get(recipeId)
        .catch((e) => (e.status === 404 ? null : Promise.reject(e)));
      if (!recipe || recipe.family_id !== user.family_id) {
        return Response.json({ error: 'Recipe not found' }, { status: 404 });
      }
    } else if (sentRecipe && str(sentRecipe.title, 200)) {
      recipe = {
        id: '',
        title: str(sentRecipe.title, 200),
        ingredients: Array.isArray(sentRecipe.ingredients)
          ? sentRecipe.ingredients.filter((i) => typeof i === 'string' && i.trim()).slice(0, 100)
          : [],
        instructions: str(sentRecipe.instructions, 20000),
        image_url: str(sentRecipe.image_url, 1000),
        source: str(sentRecipe.source, 200),
      };
    } else {
      return Response.json({ error: 'recipe_id or recipe is required' }, { status: 400 });
    }

    // Only families with an accepted sharing connection can receive a suggestion.
    const [outgoing, incoming] = await Promise.all([
      base44.asServiceRole.entities.FamilyShare.filter({ requester_family_id: user.family_id, target_family_id: toFamilyId, status: 'accepted' }),
      base44.asServiceRole.entities.FamilyShare.filter({ requester_family_id: toFamilyId, target_family_id: user.family_id, status: 'accepted' }),
    ]);
    if (outgoing.length === 0 && incoming.length === 0) {
      return Response.json({ error: 'You can only suggest recipes to families you are connected with' }, { status: 403 });
    }

    const [targetFamily, myFamily] = await Promise.all([
      base44.asServiceRole.entities.Family.get(toFamilyId).catch(() => null),
      base44.asServiceRole.entities.Family.get(user.family_id).catch(() => null),
    ]);
    if (!targetFamily) return Response.json({ error: 'Family not found' }, { status: 404 });

    const existing = await base44.entities.FamilyRecipeSuggestion.filter({
      from_family_id: user.family_id,
      to_family_id: toFamilyId,
      ...(recipeId ? { source_recipe_id: recipeId } : { recipe_title: recipe.title }),
      status: 'active',
    });
    if (existing.length > 0) return Response.json({ ok: true, duplicate: true });

    const suggestion = await base44.entities.FamilyRecipeSuggestion.create({
      from_family_id: user.family_id,
      from_family_name: myFamily?.name || user.family_name || 'A family',
      to_family_id: toFamilyId,
      source_recipe_id: recipeId || '',
      recipe_title: recipe.title,
      ingredients: Array.isArray(recipe.ingredients) ? recipe.ingredients : [],
      instructions: recipe.instructions || '',
      image_url: recipe.image_url || '',
      source: recipe.source || '',
      suggested_by_name: user.full_name || user.email || 'A family member',
      status: 'active',
    });

    return Response.json({ ok: true, suggestion });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}