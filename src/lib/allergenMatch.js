// Matches a pantry/shopping item against the allergens and sensitivities
// tracked for the family. The match is by containment, so a tracked allergen
// like "peanut" also flags "Peanut Butter", not just an item named "peanut".

const normalize = (value) =>
  (value || "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

// Light plural tolerance so "peanuts" and "peanut" match each other.
const singular = (word) =>
  word.endsWith("ies") ? `${word.slice(0, -3)}y` : word.endsWith("s") ? word.slice(0, -1) : word;

export function itemMatchesAllergen(itemName, allergenName) {
  const item = normalize(itemName);
  const allergen = normalize(allergenName);
  if (!item || !allergen) return false;

  // Whole words for a single-word allergen ("egg" flags "Eggs" but not "Eggplant"),
  // containment for a phrase ("peanut butter" flags "Crunchy Peanut Butter").
  const itemWords = item.split(" ").map(singular);
  return allergen.split(" ").every((term) => itemWords.includes(singular(term)));
}

export function flagsForItem(flags, itemName) {
  if (!Array.isArray(flags) || !flags.length) return [];
  return flags.filter((flag) => itemMatchesAllergen(itemName, flag.item_name));
}