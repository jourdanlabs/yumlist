import { useState, useEffect, useCallback } from "react";
import { base44 } from "@/api/base44Client";

export function useReactions(familyId, targetType, userId) {
  const [reactions, setReactions] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!familyId) { setLoading(false); return; }
    setLoading(true);
    try {
      const r = await base44.entities.Reaction.filter({ family_id: familyId, target_type: targetType });
      setReactions(r);
    } catch (e) {
      // ignore
    } finally {
      setLoading(false);
    }
  }, [familyId, targetType]);

  useEffect(() => { load(); }, [load]);

  // A vote belongs to the acting member: a kid profile when one is selected,
  // otherwise the signed-in account.
  const isMine = (r, actingMember) =>
    actingMember?.id ? r.member_id === actingMember.id : r.created_by_id === userId && !r.member_id;

  const countsFor = (targetId, actingMember) => {
    const forTarget = reactions.filter((r) => r.target_id === targetId);
    const likes = forTarget.filter((r) => r.reaction === "like").length;
    const dislikes = forTarget.filter((r) => r.reaction === "dislike").length;
    const neutrals = forTarget.filter((r) => r.reaction === "neutral").length;
    const mine = forTarget.find((r) => isMine(r, actingMember));
    return { likes, dislikes, neutrals, myReaction: mine ? mine.reaction : null };
  };

  const votersFor = (targetId) =>
    reactions
      .filter((r) => r.target_id === targetId)
      .map((r) => ({ reaction: r.reaction, name: r.member_name || "", created_by_id: r.created_by_id }));

  const react = async (targetId, reaction, actingMember) => {
    const existing = reactions.find((r) => r.target_id === targetId && isMine(r, actingMember));
    const memberFields = actingMember?.id
      ? { member_id: actingMember.id, member_name: actingMember.name || "" }
      : {};
    const snapshot = reactions;
    try {
      if (existing) {
        if (existing.reaction === reaction) {
          setReactions((prev) => prev.filter((r) => r.id !== existing.id));
          await base44.entities.Reaction.delete(existing.id);
        } else {
          const optimistic = { ...existing, reaction };
          setReactions((prev) => prev.map((r) => (r.id === existing.id ? optimistic : r)));
          const updated = await base44.entities.Reaction.update(existing.id, { reaction });
          setReactions((prev) => prev.map((r) => (r.id === existing.id ? updated : r)));
        }
      } else {
        const tempId = `temp_${Date.now()}`;
        const optimistic = { id: tempId, target_type: targetType, target_id: targetId, reaction, family_id: familyId, created_by_id: userId, ...memberFields };
        setReactions((prev) => [...prev, optimistic]);
        const created = await base44.entities.Reaction.create({
          target_type: targetType,
          target_id: targetId,
          reaction,
          family_id: familyId,
          ...memberFields,
        });
        setReactions((prev) => prev.map((r) => (r.id === tempId ? created : r)));
      }
    } catch (e) {
      setReactions(snapshot);
      throw e;
    }
  };

  return { reactions, loading, reload: load, countsFor, votersFor, react };
}