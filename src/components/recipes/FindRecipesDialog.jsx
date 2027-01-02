import React, { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription,
} from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Search, Check, Send } from "lucide-react";
import { Image } from "@/components/ui/image";
import { toast } from "@/components/ui/use-toast";
import RecipePreview from "@/components/recipes/RecipePreview";

export default function FindRecipesDialog({ open, onOpenChange, familyId, onImported }) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState(null);
  const [searching, setSearching] = useState(false);
  const [saving, setSaving] = useState(null);
  const [saved, setSaved] = useState([]);
  const [openId, setOpenId] = useState(null);
  const [families, setFamilies] = useState([]);
  const [suggestFamily, setSuggestFamily] = useState("");
  const [suggesting, setSuggesting] = useState(null);
  const [suggested, setSuggested] = useState([]);

  // Families you share with, so a found recipe can be sent straight to their suggestions.
  useEffect(() => {
    if (!open || !familyId) return;
    let active = true;
    setSuggestFamily("");
    (async () => {
      try {
        const [outgoing, incoming] = await Promise.all([
          base44.entities.FamilyShare.filter({ requester_family_id: familyId, status: "accepted" }),
          base44.entities.FamilyShare.filter({ target_family_id: familyId, status: "accepted" }),
        ]);
        const ids = [...outgoing, ...incoming].map((s) =>
          s.requester_family_id === familyId ? s.target_family_id : s.requester_family_id
        );
        if (ids.length === 0) return;
        const res = await base44.functions.invoke("getFamilyNames", { ids });
        const names = res.data?.names || {};
        if (active) setFamilies(ids.map((id) => ({ id, name: names[id] || "Connected family" })));
      } catch {
        // no connected families to show
      }
    })();
    return () => { active = false; };
  }, [open, familyId]);

  const suggest = async (recipe) => {
    if (!suggestFamily) return;
    setSuggesting(recipe.external_id);
    try {
      const res = await base44.functions.invoke("suggestRecipeToFamily", {
        to_family_id: suggestFamily,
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
      const name = families.find((f) => f.id === suggestFamily)?.name;
      toast({
        title: res.data?.duplicate ? "Already suggested" : `Suggested to ${name}`,
        description: res.data?.duplicate
          ? `That recipe is already waiting for ${name}.`
          : `"${recipe.title}" is in their recipe suggestions.`,
      });
    } catch {
      toast({ title: "Could not send that suggestion", variant: "destructive" });
    } finally {
      setSuggesting(null);
    }
  };

  const search = async () => {
    const q = query.trim();
    if (q.length < 2 || searching) return;
    setSearching(true);
    try {
      const res = await base44.functions.invoke("searchRecipes", { query: q });
      setResults(res.data?.recipes || []);
      setSaved([]);
      setSuggested([]);
    } catch (e) {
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
      toast({ title: `"${recipe.title}" saved` });
      onImported?.();
    } catch (e) {
      toast({ title: "Could not save that recipe", variant: "destructive" });
    } finally {
      setSaving(null);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Find recipes</DialogTitle>
          <DialogDescription>
            Search by dish name, several words, or an ingredient — then save what you like to your family.
          </DialogDescription>
        </DialogHeader>

        <div className="flex gap-2">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter") search(); }}
              placeholder="Search a dish or ingredient…"
              className="pl-9"
            />
          </div>
          <Button onClick={search} disabled={searching || query.trim().length < 2} className="shrink-0">
            {searching ? "Searching…" : "Search"}
          </Button>
        </div>

        {families.length > 0 && (
          <div className="space-y-1">
            <p className="text-xs text-muted-foreground">Suggest found recipes to</p>
            <Select value={suggestFamily} onValueChange={setSuggestFamily}>
              <SelectTrigger>
                <SelectValue placeholder="Choose a family (optional)" />
              </SelectTrigger>
              <SelectContent>
                {families.map((f) => (
                  <SelectItem key={f.id} value={f.id}>{f.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}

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
                      <div className="flex-1 min-w-0">
                        <h3 className="text-sm font-medium truncate">{recipe.title}</h3>
                        <p className="text-xs text-muted-foreground">
                          {[recipe.category, recipe.cuisine, recipe.source_name].filter(Boolean).join(" · ")} · {recipe.ingredients.length} ingredients
                        </p>
                        <div className="mt-2 flex flex-wrap items-center gap-2">
                          <Button
                            size="sm"
                            variant={isSaved ? "secondary" : "outline"}
                            disabled={isSaved || saving === recipe.external_id}
                            onClick={() => save(recipe)}
                          >
                            {isSaved ? <><Check className="w-4 h-4 mr-1" /> Saved</> : saving === recipe.external_id ? "Saving…" : "Save to my recipes"}
                          </Button>
                          {suggestFamily && (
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
                                <><Send className="w-4 h-4 mr-1" /> Suggest to {families.find((f) => f.id === suggestFamily)?.name || "them"}</>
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
                    {openId === recipe.external_id && <RecipePreview recipe={recipe} />}
                  </div>
                );
              })
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}