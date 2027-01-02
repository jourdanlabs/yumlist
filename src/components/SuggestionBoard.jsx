import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { ThumbsUp, ThumbsDown, ShoppingCart, Megaphone, Trash2, ChevronDown, AlertTriangle } from "lucide-react";
import { useReactions } from "@/hooks/useReactions";
import useAvoidNames from "@/hooks/useAvoidNames";
import { ingredientMatchesLiked } from "@/lib/ingredientMatch";
import { cn } from "@/lib/utils";

export default function SuggestionBoard({ suggestions, familyId, userId, recipes, onShop, onDelete }) {
  const { countsFor, react } = useReactions(familyId, "suggestion", userId);
  const avoidNames = useAvoidNames(familyId);
  const [openId, setOpenId] = useState(null);

  if (!suggestions || suggestions.length === 0) return null;

  const handleShop = (s) => {
    const recipe = recipes.find((r) => r.id === s.recipe_id);
    if (recipe) onShop?.(recipe, s.id);
  };

  // Opening a suggestion lets the member who suggested it know it was read.
  const toggleOpen = (s) => {
    const next = openId === s.id ? null : s.id;
    setOpenId(next);
    if (next) {
      base44.functions.invoke("notifySuggestionViewed", { suggestion_id: s.id }).catch(() => {});
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2 text-sm font-medium text-amber-700">
        <Megaphone className="w-4 h-4" /> Family suggestions
      </div>
      {suggestions.map((s) => {
        const counts = countsFor(s.id);
        const isOpen = openId === s.id;
        const recipe = recipes.find((r) => r.id === s.recipe_id);
        const ingredients = (recipe?.ingredients || []).filter(Boolean);
        const clashes = ingredients.filter((ing) => ingredientMatchesLiked(ing, avoidNames));
        const hasVoted = counts.myReaction === "like" || counts.myReaction === "dislike";
        return (
          <div key={s.id} className="rounded-2xl border border-amber-200 bg-amber-50/50 dark:bg-amber-950/30 p-4">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <button
                  type="button"
                  onClick={() => toggleOpen(s)}
                  aria-expanded={isOpen}
                  className="flex items-start gap-1 text-left"
                >
                  <h3 className="font-medium break-words">{s.recipe_title}</h3>
                  <ChevronDown className={cn("w-4 h-4 mt-0.5 shrink-0 text-muted-foreground transition-transform", isOpen && "rotate-180")} />
                </button>
                <p className="text-xs text-muted-foreground">Suggested by {s.suggested_by_name || "a member"}</p>
              </div>
            </div>

            {isOpen && (
              <div className="mt-3 space-y-2 border-t border-amber-200 pt-3 text-sm">
                <div>
                  <div className="font-medium mb-1">Ingredients</div>
                  {ingredients.length === 0 ? (
                    <p className="text-muted-foreground">No ingredients listed.</p>
                  ) : (
                    <ul className="space-y-0.5 text-muted-foreground">
                      {ingredients.map((ing, i) => {
                        const clash = ingredientMatchesLiked(ing, avoidNames);
                        return (
                          <li key={i} className={cn("flex items-start gap-1.5", clash && "text-red-700")}>
                            {clash ? (
                              <AlertTriangle className="w-3.5 h-3.5 mt-0.5 shrink-0 text-red-600" />
                            ) : (
                              <span className="w-3.5 shrink-0" />
                            )}
                            <span>{ing}</span>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                  {clashes.length > 0 && (
                    <p className="mt-1.5 text-xs text-red-700">
                      {clashes.length} of {ingredients.length} ingredients match your family's dislikes or allergies.
                    </p>
                  )}
                </div>
                <div>
                  <div className="font-medium mb-1">Instructions</div>
                  <p className="text-muted-foreground whitespace-pre-line">
                    {recipe?.instructions || "No instructions listed."}
                  </p>
                </div>
              </div>
            )}

            <div className="mt-3 flex flex-wrap items-center gap-2">
              <button
                onClick={() => react(s.id, "like")}
                className={cn(
                  "flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium border transition-colors",
                  counts.myReaction === "like"
                    ? "bg-green-500 text-white border-green-500"
                    : "bg-card text-green-600 border-green-200 hover:bg-green-50 dark:bg-green-950/30 dark:text-green-400 dark:border-green-800"
                )}
              >
                <ThumbsUp className="w-4 h-4" /> {counts.likes}
              </button>
              <button
                onClick={() => react(s.id, "dislike")}
                className={cn(
                  "flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium border transition-colors",
                  counts.myReaction === "dislike"
                    ? "bg-red-500 text-white border-red-500"
                    : "bg-card text-red-600 border-red-200 hover:bg-red-50 dark:bg-red-950/30 dark:text-red-400 dark:border-red-800"
                )}
              >
                <ThumbsDown className="w-4 h-4" /> {counts.dislikes}
              </button>
              {hasVoted && (
                <button
                  onClick={() => onDelete?.(s)}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium border border-border bg-card text-muted-foreground hover:text-destructive hover:border-destructive/40 transition-colors"
                >
                  <Trash2 className="w-4 h-4" /> Delete
                </button>
              )}
              <button
                onClick={() => handleShop(s)}
                className="ml-auto flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium bg-primary text-primary-foreground hover:bg-primary/90 transition-colors"
              >
                <ShoppingCart className="w-4 h-4" /> Shop for this
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}