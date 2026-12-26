import React, { useState, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { Bell } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import { Popover, PopoverTrigger, PopoverContent } from "@/components/ui/popover";
import { cn } from "@/lib/utils";

const REACTION_LABEL = {
  like: "liked",
  dislike: "disliked",
  neutral: "marked neutral",
};

function timeAgo(dateStr) {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}

async function fetchNotifications(familyId, userId, userName) {
  // Regular members cannot read the User entity, so member names come from the
  // family-member function instead; a failure there must not empty the bell.
  const [members, reactions, allItems, recipes, storeNotices, suggestions, familySuggestions] = await Promise.all([
    base44.functions
      .invoke("getFamilyMembers")
      .then((res) => res?.data?.members || [])
      .catch(() => []),
    base44.entities.Reaction.filter({ family_id: familyId }, "-created_date", 30),
    base44.entities.GroceryItem.filter({ family_id: familyId }, "-created_date"),
    base44.entities.Recipe.filter({ family_id: familyId }),
    base44.entities.StoreNotice.filter({ family_id: familyId }, "-created_date", 20),
    base44.entities.RecipeSuggestion.filter({ family_id: familyId, status: "active" }, "-created_date", 20),
    base44.entities.FamilyRecipeSuggestion.filter({ to_family_id: familyId, status: "active" }, "-created_date", 20),
  ]);

  const memberName = (id) => {
    const m = members.find((mm) => mm.id === id);
    return m?.display_name || m?.full_name || "A member";
  };

  const recipeName = (id) => recipes.find((r) => r.id === id)?.title || "a recipe";
  const itemName = (id) => allItems.find((i) => i.id === id)?.name || "an item";

  const reactionNotifs = reactions
    .filter((r) => r.created_by_id !== userId && r.target_type !== "suggestion")
    .map((r) => ({
      id: r.id,
      type: "reaction",
      who: memberName(r.created_by_id),
      verb: REACTION_LABEL[r.reaction] || "reacted to",
      target: r.target_type === "recipe" ? recipeName(r.target_id) : itemName(r.target_id),
      targetLabel: r.target_type === "recipe" ? "recipe" : "item",
      date: r.created_date,
    }));

  const requestedItems = allItems.slice(0, 50);
  const requestNotifs = requestedItems
    .filter((i) => i.recipe_title && (i.requested_by_name || "") !== (userName || ""))
    .map((i) => ({
      id: `req-${i.id}`,
      type: "request",
      who: i.requested_by_name || "A member",
      verb: "requested ingredients for",
      target: i.recipe_title,
      targetLabel: "recipe",
      date: i.created_date,
    }));

  const suggestionNotifs = suggestions
    .filter((s) => s.created_by_id !== userId)
    .map((s) => ({
      id: `sug-${s.id}`,
      type: "suggestion",
      who: s.suggested_by_name || memberName(s.created_by_id),
      verb: "suggested cooking",
      target: s.recipe_title,
      targetLabel: "recipe",
      date: s.created_date,
    }));

  // Recipes suggested by connected families.
  const familySuggestionNotifs = familySuggestions.map((s) => ({
    id: `famsug-${s.id}`,
    type: "family-suggestion",
    who: s.from_family_name || "Another family",
    verb: "suggested",
    target: s.recipe_title,
    targetLabel: "recipe",
    date: s.created_date,
  }));

  // One notice per recipe whose ingredients someone checked off as bought.
  const boughtByRecipe = {};
  if (userName) {
    allItems
      .filter((i) => i.bought_at && i.recipe_title && (i.requested_by_name || "") === userName)
      .forEach((i) => {
        const existing = boughtByRecipe[i.recipe_title];
        if (!existing || new Date(i.bought_at).getTime() > new Date(existing.date).getTime()) {
          boughtByRecipe[i.recipe_title] = {
            date: i.bought_at,
            who: i.bought_by_name || existing?.who || "A family member",
          };
        }
      });
  }

  const boughtNotifs = Object.entries(boughtByRecipe).map(([title, v]) => ({
    id: `bought-${title}`,
    type: "bought",
    who: v.who,
    verb: "bought your ingredients for",
    target: title,
    targetLabel: "recipe",
    date: v.date,
  }));

  // Everyone in the family sees the alert, including the shopper who sent it.
  const storeNotifs = storeNotices.map((s) => {
    const mine = s.shopper_id ? s.shopper_id === userId : s.created_by_id === userId;
    return {
      id: `store-${s.id}`,
      type: "store",
      who: mine ? "You" : s.shopper_name || memberName(s.created_by_id),
      verb: mine
        ? (s.store_name ? "are shopping at" : "are at the store")
        : (s.store_name ? "is shopping at" : "is at the store"),
      target: s.store_name || s.note || "shopping now",
      link: s.store_url || null,
      targetLabel: "shopping",
      date: s.created_date,
    };
  });

  return [
    ...reactionNotifs,
    ...suggestionNotifs,
    ...familySuggestionNotifs,
    ...requestNotifs,
    ...storeNotifs,
    ...boughtNotifs,
  ]
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
    .slice(0, 20);
}

export default function NotificationsBell({ className }) {
  const { user } = useCurrentUser();
  const familyId = user?.family_id;
  const [open, setOpen] = useState(false);
  const [lastSeen, setLastSeen] = useState(() => {
    const stored = localStorage.getItem(`fp_notif_seen_${familyId || "x"}`);
    return stored ? Number(stored) : 0;
  });

  const { data: notifications = [], isLoading: loading } = useQuery({
    queryKey: ["notifications", familyId, user?.id],
    queryFn: () => fetchNotifications(familyId, user?.id, user?.full_name || user?.email || ""),
    enabled: !!familyId,
    staleTime: 30_000,
  });

  const newCount = useMemo(
    () => notifications.filter((n) => new Date(n.date).getTime() > lastSeen).length,
    [notifications, lastSeen]
  );

  const handleOpenChange = (v) => {
    setOpen(v);
    if (v && notifications.length) {
      const now = Date.now();
      const latest = Math.max(...notifications.map((n) => new Date(n.date).getTime()));
      const seen = Math.max(now, latest);
      localStorage.setItem(`fp_notif_seen_${familyId}`, String(seen));
      setLastSeen(seen);
    }
  };

  return (
    <Popover onOpenChange={handleOpenChange}>
      <PopoverTrigger asChild>
        <button
          className={cn("relative inline-flex items-center justify-center w-9 h-9 rounded-full text-muted-foreground hover:bg-accent hover:text-foreground transition-colors", className)}
          aria-label="Notifications"
        >
          <Bell className="w-5 h-5" />
          {newCount > 0 && (
            <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-primary text-primary-foreground text-[10px] font-semibold flex items-center justify-center">
              {newCount > 9 ? "9+" : newCount}
            </span>
          )}
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 p-0">
        <div className="px-3 py-2.5 border-b border-border font-semibold text-sm">Notifications</div>
        <div className="max-h-80 overflow-y-auto">
          {loading ? (
            <div className="px-3 py-6 text-center text-sm text-muted-foreground">Loading…</div>
          ) : notifications.length === 0 ? (
            <div className="px-3 py-6 text-center text-sm text-muted-foreground">No recent activity</div>
          ) : (
            notifications.map((n) => {
              const isNew = new Date(n.date).getTime() > lastSeen;
              return (
                <div key={n.id} className={cn("px-3 py-2.5 border-b border-border last:border-0 flex gap-2", isNew && "bg-accent/50")}>
                  <div className="flex-1 min-w-0">
                    <div className="text-sm leading-snug">
                      <span className="font-medium">{n.who}</span>{" "}
                      <span className="text-muted-foreground">{n.verb}</span>{" "}
                      {n.link ? (
                        <a
                          href={n.link}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-medium text-primary underline underline-offset-2 break-words"
                        >
                          {n.target}
                        </a>
                      ) : (
                        <span className="font-medium truncate">{n.target}</span>
                      )}
                    </div>
                    <div className="text-sm text-muted-foreground mt-0.5">{timeAgo(n.date)}</div>
                  </div>
                  {isNew && <span className="mt-1 w-2 h-2 rounded-full bg-primary shrink-0" />}
                </div>
              );
            })
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}