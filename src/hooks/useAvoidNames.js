import { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";

// Lowercased names the family dislikes or has flagged as an allergy/sensitivity.
export default function useAvoidNames(familyId) {
  const [avoidNames, setAvoidNames] = useState(new Set());

  useEffect(() => {
    if (!familyId) return;
    let active = true;
    Promise.all([
      base44.entities.GroceryItem.filter({ family_id: familyId }),
      base44.entities.Reaction.filter({ family_id: familyId, target_type: "item", reaction: "dislike" }),
      base44.entities.AllergyFlag.filter({ family_id: familyId }),
    ])
      .then(([items, reactions, flags]) => {
        const nameById = {};
        (items || []).forEach((i) => { if (i.name) nameById[i.id] = i.name; });
        const names = new Set();
        (reactions || []).forEach((r) => {
          const name = nameById[r.target_id];
          if (name) names.add(name.toLowerCase());
        });
        (Array.isArray(flags) ? flags : flags?.items || []).forEach((f) => {
          if (f.item_name) names.add(f.item_name.toLowerCase());
        });
        if (active) setAvoidNames(names);
      })
      .catch(() => {});
    return () => { active = false; };
  }, [familyId]);

  return avoidNames;
}