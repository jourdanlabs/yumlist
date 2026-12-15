import { createClientFromRequest } from 'npm:@base44/sdk@0.8.49';

export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me().catch(() => null);
    if (!user || !user.family_id) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await req.json().catch(() => ({}));
    const targetId = String(body.family_id || '').trim();
    if (!targetId) return Response.json({ error: 'family_id is required' }, { status: 400 });

    // Verify an accepted sharing connection exists (either direction).
    // Only trust shares that were updated after creation: the FamilyShare update
    // rule restricts updates to the target family, so an accepted record with
    // updated_date > created_date proves the target family consented. A record
    // forged by the requester with status "accepted" at creation has equal dates.
    const isLegitAccepted = (share) =>
      share.status === 'accepted' &&
      new Date(share.updated_date).getTime() > new Date(share.created_date).getTime();

    const [outgoing, incoming] = await Promise.all([
      base44.asServiceRole.entities.FamilyShare.filter({ requester_family_id: user.family_id, target_family_id: targetId, status: 'accepted' }),
      base44.asServiceRole.entities.FamilyShare.filter({ requester_family_id: targetId, target_family_id: user.family_id, status: 'accepted' }),
    ]);
    if (![...outgoing, ...incoming].some(isLegitAccepted)) {
      return Response.json({ allowed: false });
    }

    const today = new Date().toISOString().slice(0, 10);
    const [fam, recipes, reactions, flags, events, items, myRecipes] = await Promise.all([
      base44.asServiceRole.entities.Family.get(targetId).catch(() => null),
      base44.asServiceRole.entities.Recipe.filter({ family_id: targetId }, '-created_date', 100),
      base44.asServiceRole.entities.Reaction.filter({ family_id: targetId }, '-created_date', 300),
      base44.asServiceRole.entities.AllergyFlag.filter({ family_id: targetId }, '-created_date', 100),
      base44.asServiceRole.entities.PartyEvent.filter({ family_id: targetId }, 'event_date', 100),
      base44.asServiceRole.entities.GroceryItem.filter({ family_id: targetId }, '-created_date', 200),
      base44.asServiceRole.entities.Recipe.filter({ family_id: user.family_id }, '-created_date', 500),
    ]);

    // Recipes already saved in the requester's own collection, matched by title.
    const normTitle = (t) => String(t || '').trim().toLowerCase();
    const myRecipeList = Array.isArray(myRecipes) ? myRecipes : myRecipes?.items || [];
    const myTitles = new Set(myRecipeList.map((r) => normTitle(r.title)));

    // Reactions store the voted item/recipe id, so resolve the name on the target family's data.
    const itemNames = new Map(items.map((it) => [it.id, it.name]));
    const itemCategories = new Map(items.map((it) => [it.id, it.category || 'Uncategorized']));
    const recipeTitles = new Map(recipes.map((r) => [r.id, r.title]));
    const nameFor = (r) =>
      r.target_type === 'item' ? itemNames.get(r.target_id) : recipeTitles.get(r.target_id);

    // One row per voted item/recipe, with every member who voted that way.
    const voteMap = new Map();
    reactions
      .filter((r) => (r.reaction === 'like' || r.reaction === 'dislike') && nameFor(r))
      .forEach((r) => {
        const key = `${r.reaction}:${r.target_id}`;
        const entry = voteMap.get(key) || {
          id: key,
          name: nameFor(r),
          target_type: r.target_type,
          category: r.target_type === 'item'
            ? (itemCategories.get(r.target_id) || 'Uncategorized')
            : 'Recipes',
          reaction: r.reaction,
          members: [],
        };
        if (r.member_name && !entry.members.includes(r.member_name)) entry.members.push(r.member_name);
        voteMap.set(key, entry);
      });
    const votes = [...voteMap.values()].map((v) => ({
      id: v.id, name: v.name, target_type: v.target_type, category: v.category,
      reaction: v.reaction, member_name: v.members.join(', '),
    }));

    return Response.json({
      allowed: true,
      family: fam ? { id: fam.id, name: fam.name } : null,
      likes: votes.filter((v) => v.reaction === 'like'),
      dislikes: votes.filter((v) => v.reaction === 'dislike'),
      allergies: flags.map((f) => ({
        id: f.id, item_name: f.item_name, flag_type: f.flag_type,
        severity: f.severity, member_name: f.member_name || '', notes: f.notes || '',
      })),
      recipes: recipes.map((r) => ({
        id: r.id, title: r.title, ingredients: r.ingredients,
        instructions: r.instructions, image_url: r.image_url, source: r.source,
        already_saved: myTitles.has(normTitle(r.title)),
      })),
      events: events
        .filter((e) => e.event_date && e.event_date >= today)
        .map((e) => ({ id: e.id, name: e.name, event_date: e.event_date })),
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}