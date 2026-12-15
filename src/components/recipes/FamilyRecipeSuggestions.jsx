import React, { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Check, ChevronDown, ChefHat, Plus, X } from "lucide-react";
import { useToast } from "@/components/ui/use-toast";
import { ingredientMatch, ingredientMatchesLiked } from "@/lib/ingredientMatch";

export default function FamilyRecipeSuggestions({ familyId, likedNames, onSaved }) {
  const { toast } = useToast();
  const [suggestions, setSuggestions] = useState([]);
  const [openId, setOpenId] = useState(null);
  const [busyId, setBusyId] = useState(null);

  useEffect(() => {
    if (!familyId) return;
    let active = true;
    base44.entities.FamilyRecipeSuggestion
      .filter({ to_family_id: familyId, status: "active" }, "-created_date", 20)
      .then((rows) => { if (active) setSuggestions(rows || []); })
      .catch(() => {});
    return () => { active = false; };
  }, [familyId]);

  const save = async (s) => {
    setBusyId(s.id);
    try {
      await base44.entities.Recipe.create({
        title: s.recipe_title,
        ingredients: s.ingredients || [],
        instructions: s.instructions || "",
        image_url: s.image_url || "",
        source: s.source || `Suggested by ${s.from_family_name}`,
        family_id: familyId,
      });
      await base44.entities.FamilyRecipeSuggestion.update(s.id, { status: "saved" });
      setSuggestions((prev) => prev.filter((x) => x.id !== s.id));
      toast({ title: `Saved ${s.recipe_title} to your recipes` });
      onSaved?.();
    } catch {
      toast({ title: "Could not save that recipe", variant: "destructive" });
    } finally {
      setBusyId(null);
    }
  };

  const dismiss = async (s) => {
    setBusyId(s.id);
    try {
      await base44.entities.FamilyRecipeSuggestion.update(s.id, { status: "dismissed" });
      setSuggestions((prev) => prev.filter((x) => x.id !== s.id));
    } catch {
      toast({ title: "Could not dismiss that suggestion", variant: "destructive" });
    } finally {
      setBusyId(null);
    }
  };

  const hasLikes = (likedNames?.size ?? likedNames?.length ?? 0) > 0;

  if (suggestions.length === 0) return null;

  return (
    <div className="space-y-3">
      <div>
        <h2 className="font-heading text-base sm:text-lg font-semibold flex items-center gap-2">
          <ChefHat className="w-4 h-4" /> Suggested by other families ({suggestions.length})
        </h2>
        <p className="text-xs sm:text-sm text-muted-foreground">
          Recipes another family thought you'd like, scored against your family's likes.
        </p>
      </div>

      {suggestions.map((s) => {
        const ingredients = (s.ingredients || []).filter(Boolean);
        const match = ingredientMatch(ingredients, likedNames);
        const isOpen = openId === s.id;
        return (
          <Card key={s.id} className="border-dashed">
            <CardContent className="py-3 px-4 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="font-medium text-sm sm:text-base break-words">{s.recipe_title}</div>
                  <div className="text-xs text-muted-foreground">
                    From {s.from_family_name || "another family"}
                    {s.suggested_by_name ? ` · ${s.suggested_by_name}` : ""}
                  </div>
                  <div className="flex flex-wrap items-center gap-2 mt-1.5">
                    <Badge
                      className={
                        !hasLikes
                          ? "bg-muted text-muted-foreground border-border"
                          : match.percent >= 50
                          ? "bg-green-100 text-green-800 border-green-300"
                          : "bg-amber-100 text-amber-800 border-amber-300"
                      }
                    >
                      {!hasLikes
                        ? "Like items to see a match"
                        : match.total === 0
                        ? "No ingredients listed"
                        : `${match.percent}% match`}
                    </Badge>
                    {hasLikes && match.total > 0 && (
                      <span className="text-xs text-muted-foreground">
                        {match.matched} of {match.total} ingredients match your family's likes
                      </span>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <Button size="sm" onClick={() => save(s)} disabled={busyId === s.id}>
                    <Plus className="w-4 h-4 mr-1" /> Save
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => dismiss(s)} disabled={busyId === s.id} aria-label="Dismiss suggestion">
                    <X className="w-4 h-4" />
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => setOpenId(isOpen ? null : s.id)}>
                    {isOpen ? "Hide" : "View"}
                    <ChevronDown className={`w-4 h-4 ml-1 transition-transform ${isOpen ? "rotate-180" : ""}`} />
                  </Button>
                </div>
              </div>

              {isOpen && (
                <div className="space-y-3 border-t border-border pt-3">
                  <div>
                    <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-1">Ingredients</div>
                    {ingredients.length === 0 ? (
                      <p className="text-sm text-muted-foreground">No ingredients listed.</p>
                    ) : (
                      <ul className="space-y-0.5 text-sm">
                        {ingredients.map((ing, i) => {
                          const hit = ingredientMatchesLiked(ing, likedNames);
                          return (
                            <li key={i} className="flex items-start gap-1.5">
                              <Check className={`w-3.5 h-3.5 mt-0.5 shrink-0 ${hit ? "text-green-600" : "text-transparent"}`} />
                              <span className={hit ? "" : "text-muted-foreground"}>{ing}</span>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </div>
                  <div>
                    <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-1">Instructions</div>
                    <p className="text-sm whitespace-pre-line">{s.instructions || "No instructions listed."}</p>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}