import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Search, Check, Send } from "lucide-react";
import { Image } from "@/components/ui/image";
import { toast } from "@/components/ui/use-toast";
import RecipePreview from "@/components/recipes/RecipePreview";
import TasteMatchBadges from "@/components/recipes/TasteMatchBadges";
import { ingredientMatch } from "@/lib/ingredientMatch";

// Search brand-new recipes online and score them against a shared family's tastes.
export default function SharedFamilyRecipeSearch({ familyId, targetFamilyId, familyName, likedNames, avoidNames }) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState(null);
  const [searching, setSearching] = useState(false);
  const [saving, setSaving] = useState(null);
  const [saved, setSaved] = useState([]);
  const [suggesting, setSuggesting] = useState(null);
  const [suggested, setSuggested] = useState([]);
  const [openId, setOpenId] = useState(null);

  // Highest like match first; on a tie, the recipe with fewer dislikes/allergies wins.
  const sortByMatch = (list) =>
    [...list].sort(
      (a, b) =>
        ingredientMatch(b.ingredients, likedNames).percent -
          ingredientMatch(a.ingredients, likedNames).percent ||
        ingredientMatch(a.ingredients, avoidNames).percent -
          ingredientMatch(b.ingredients, avoidNames).percent
    );

  const search = async () => {
    const q = query.trim();
    if (q.length < 2 || searching) return;
    setSearching(true);
    try {
      const res = await base44.functions.invoke("searchRecipes", { query: q });
      const list = res.data?.recipes || [];
      setResults(sortByMatch(list));
      setSaved([]);
      setSuggested([]);
      setOpenId(null);
    } catch {
      toast({ title: "Could not search recipes", variant: "destructive" });
    } finally {
      setSearching(false);
    }
  };

  const save = async (recipe) => {
    setSaving(recipe.external_id);
    try {
      await base44.entities.Recipe.create({
        family_id: familyId,
        title: recipe.title,
        ingredients: recipe.ingredients,
        instructions: recipe.instructions,
        image_url: recipe.image_url || "",
        source: [recipe.source_name, recipe.cuisine].filter(Boolean).join(" · ") || "Web search",
      });
      setSaved((list) => [...list, recipe.external_id]);
      toast({ title: `"${recipe.title}" saved to your recipes` });
    } catch {
      toast({ title: "Could not save that recipe", variant: "destructive" });
    } finally {
      setSaving(null);
    }
  };

  // Send a found recipe straight to the other family's suggestions, without saving it locally.
  const suggest = async (recipe) => {
    if (!targetFamilyId) return;
    setSuggesting(recipe.external_id);
    try {
      const res = await base44.functions.invoke("suggestRecipeToFamily", {
        to_family_id: targetFamilyId,
        recipe: {
          title: recipe.title,
          ingredients: recipe.ingredients || [],
          instructions: recipe.instructions || "",
          image_url: recipe.image_url || "",
          source: [recipe.source_name, recipe.cuisine].filter(Boolean).join(" · ") || "Web search",
        },
      });
      if (res.data?.error) throw new Error(res.data.error);
      setSuggested((list) => [...list, recipe.external_id]);
      toast({
        title: res.data?.duplicate ? "Already suggested" : `Suggested to ${familyName || "them"}`,
        description: res.data?.duplicate
          ? `That recipe is already waiting for ${familyName || "them"}.`
          : `"${recipe.title}" is in their recipe suggestions.`,
      });
    } catch {
      toast({ title: "Could not send that suggestion", variant: "destructive" });
    } finally {
      setSuggesting(null);
    }
  };

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base">Find a new recipe for {familyName || "them"}</CardTitle>
        <CardDescription>
          Searches new recipes online and scores each one against their likes, dislikes and allergies. Results are sorted by highest like match.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter") search(); }}
              placeholder="Try a dish, cuisine or ingredient…"
              className="pl-9"
            />
          </div>
          <Button onClick={search} disabled={searching || query.trim().length < 2} className="shrink-0">
            {searching ? "Searching…" : "Search"}
          </Button>
        </div>

        {results !== null && (
          <div className="space-y-3">
            {results.length === 0 ? (
              <p className="text-sm text-muted-foreground">No recipes matched that search.</p>
            ) : (
              results.map((recipe) => {
                const isSaved = saved.includes(recipe.external_id);
                return (
                  <div key={recipe.external_id} className="rounded-xl border border-border bg-card p-3">
                    <div className="flex gap-3">
                      <div className="w-16 h-16 rounded-lg overflow-hidden bg-muted flex-shrink-0">
                        {recipe.image_url && (
                          <Image src={recipe.image_url} alt={recipe.title} className="w-full h-full" fittingType="fill" />
                        )}
                      </div>
                      <div className="flex-1 min-w-0 space-y-2">
                        <div>
                          <h3 className="text-sm font-medium">{recipe.title}</h3>
                          <p className="text-xs text-muted-foreground">
                            {[recipe.category, recipe.cuisine, recipe.source_name].filter(Boolean).join(" · ")} · {recipe.ingredients.length} ingredients
                          </p>
                        </div>
                        <TasteMatchBadges
                          ingredients={recipe.ingredients}
                          likedNames={likedNames}
                          avoidNames={avoidNames}
                        />
                        <div className="flex flex-wrap items-center gap-2">
                          <Button
                            size="sm"
                            variant={isSaved ? "secondary" : "outline"}
                            disabled={isSaved || saving === recipe.external_id}
                            onClick={() => save(recipe)}
                          >
                            {isSaved ? <><Check className="w-4 h-4 mr-1" /> Saved</> : saving === recipe.external_id ? "Saving…" : "Save to my recipes"}
                          </Button>
                          {targetFamilyId && (
                            <Button
                              size="sm"
                              variant={suggested.includes(recipe.external_id) ? "secondary" : "default"}
                              disabled={suggested.includes(recipe.external_id) || suggesting === recipe.external_id}
                              onClick={() => suggest(recipe)}
                            >
                              {suggested.includes(recipe.external_id) ? (
                                <><Check className="w-4 h-4 mr-1" /> Suggested</>
                              ) : suggesting === recipe.external_id ? (
                                "Sending…"
                              ) : (
                                <><Send className="w-4 h-4 mr-1" /> Suggest to {familyName || "them"}</>
                              )}
                            </Button>
                          )}
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => setOpenId((id) => (id === recipe.external_id ? null : recipe.external_id))}
                          >
                            {openId === recipe.external_id ? "Hide recipe" : "View full recipe"}
                          </Button>
                        </div>
                      </div>
                    </div>
                    {openId === recipe.external_id && <RecipePreview recipe={recipe} avoidNames={avoidNames} />}
                  </div>
                );
              })
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}