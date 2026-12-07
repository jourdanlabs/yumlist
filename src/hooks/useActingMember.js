import { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";

const storageKey = (familyId) => `yumlist_acting_member_${familyId}`;

// Lets a family member vote and flag allergies on behalf of a kid they added,
// or as themselves. The choice is remembered per family.
export function useActingMember(familyId, user) {
  const [minors, setMinors] = useState([]);
  const [actingId, setActingIdState] = useState(null);

  useEffect(() => {
    if (!familyId) return;
    base44.entities.MinorProfile.filter({ family_id: familyId }, { sort: "name", limit: 50 })
      .then((page) => setMinors(page.items || []))
      .catch(() => setMinors([]));
    setActingIdState(localStorage.getItem(storageKey(familyId)) || null);
  }, [familyId]);

  const setActingId = (id) => {
    setActingIdState(id);
    if (!familyId) return;
    if (id) localStorage.setItem(storageKey(familyId), id);
    else localStorage.removeItem(storageKey(familyId));
  };

  const actingMinor = minors.find((m) => m.id === actingId) || null;
  const actingMember = actingMinor
    ? { id: actingMinor.id, name: actingMinor.name }
    : { id: null, name: user?.display_name || user?.full_name || "You" };

  return { minors, actingId: actingMinor ? actingMinor.id : null, setActingId, actingMember };
}