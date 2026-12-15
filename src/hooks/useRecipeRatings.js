import { useState, useEffect, useCallback } from "react";
import { base44 } from "@/api/base44Client";

export function useRecipeRatings(familyId, userId) {
  const [ratings, setRatings] = useState([]);

  const load = useCallback(async () => {
    if (!familyId) return;
    try {
      const rows = await base44.entities.RecipeRating.filter({ family_id: familyId });
      setRatings(rows || []);
    } catch (e) {
      // leave the board empty rather than break the page
    }
  }, [familyId]);

  useEffect(() => { load(); }, [load]);

  // A rating belongs to the acting member: a kid profile when one is selected,
  // otherwise the signed-in account.
  const isMine = (r, actingMember) =>
    actingMember?.id ? r.member_id === actingMember.id : r.created_by_id === userId && !r.member_id;

  const ratingFor = (recipeId, actingMember) => {
    const forRecipe = ratings.filter((r) => r.recipe_id === recipeId);
    const count = forRecipe.length;
    const total = forRecipe.reduce((sum, r) => sum + (Number(r.rating) || 0), 0);
    const mine = forRecipe.find((r) => isMine(r, actingMember));
    return {
      count,
      average: count ? total / count : 0,
      myRating: mine ? Number(mine.rating) || 0 : 0,
    };
  };

  const rate = async (recipe, value, actingMember) => {
    const existing = ratings.find((r) => r.recipe_id === recipe.id && isMine(r, actingMember));
    const memberFields = actingMember?.id
      ? { member_id: actingMember.id, member_name: actingMember.name || "" }
      : {};
    const snapshot = ratings;
    try {
      if (existing) {
        if (Number(existing.rating) === value) {
          setRatings((prev) => prev.filter((r) => r.id !== existing.id));
          await base44.entities.RecipeRating.delete(existing.id);
        } else {
          setRatings((prev) => prev.map((r) => (r.id === existing.id ? { ...r, rating: value } : r)));
          await base44.entities.RecipeRating.update(existing.id, { rating: value });
        }
      } else {
        const tempId = `temp_${Date.now()}`;
        setRatings((prev) => [
          ...prev,
          { id: tempId, recipe_id: recipe.id, rating: value, family_id: familyId, created_by_id: userId, ...memberFields },
        ]);
        const created = await base44.entities.RecipeRating.create({
          family_id: familyId,
          recipe_id: recipe.id,
          recipe_title: recipe.title,
          rating: value,
          ...memberFields,
        });
        setRatings((prev) => prev.map((r) => (r.id === tempId ? created : r)));
      }
    } catch (e) {
      setRatings(snapshot);
      throw e;
    }
  };

  return { ratings, ratingFor, rate, reload: load };
}