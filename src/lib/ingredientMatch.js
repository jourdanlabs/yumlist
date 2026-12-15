import { itemMatchesAllergen } from "@/lib/allergenMatch";

// Does one recipe ingredient line match something the family likes?
export function ingredientMatchesLiked(ingredient, likedNames) {
  const names = likedNames instanceof Set ? [...likedNames] : likedNames || [];
  return names.some((name) => itemMatchesAllergen(ingredient, name));
}

// Share of a recipe's ingredients that line up with the family's likes.
export function ingredientMatch(ingredients, likedNames) {
  const list = (ingredients || []).map((i) => (i || "").trim()).filter(Boolean);
  if (list.length === 0) return { percent: 0, matched: 0, total: 0 };
  const matched = list.filter((i) => ingredientMatchesLiked(i, likedNames)).length;
  return { percent: Math.round((matched / list.length) * 100), matched, total: list.length };
}