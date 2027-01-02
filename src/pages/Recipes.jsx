import React, { useEffect, useMemo, useState } from "react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Plus, Search, Sparkles, Salad, ChevronDown } from "lucide-react";
import { useToast } from "@/components/ui/use-toast";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import { useReactions } from "@/hooks/useReactions";
import { useRecipeRatings } from "@/hooks/useRecipeRatings";
import { useActingMember } from "@/hooks/useActingMember";
import ActingAsBar from "@/components/ActingAsBar";
import { normalizeCategory } from "@/lib/groceryCategories";
import RecipeCard from "@/components/RecipeCard";
import AddRecipeDialog from "@/components/AddRecipeDialog";
import RecipeSuggestions from "@/components/RecipeSuggestions";
import RecipeFilters from "@/components/RecipeFilters";
import SuggestionBoard from "@/components/SuggestionBoard";
import FamilyRecipeSuggestions from "@/components/recipes/FamilyRecipeSuggestions";
import ShareRecipeDialog from "@/components/recipes/ShareRecipeDialog";
import FindRecipesDialog from "@/components/recipes/FindRecipesDialog";
import RecipeSortSelect from "@/components/recipes/RecipeSortSelect";
import { useDiets } from "@/hooks/useDiets";
import { useRecalls } from "@/hooks/useRecalls";
import { dietConflicts } from "@/lib/diets";

export default function Recipes() {
  const { user } = useCurrentUser();
  const familyId = user?.family_id;
  const { reactions, countsFor, react, reload: reloadReactions } = useReactions(familyId, "recipe", user?.id);
  const { ratings, ratingFor, rate, reload: reloadRatings } = useRecipeRatings(familyId, user?.id);
  const { minors, actingId, setActingId, actingMember } = useActingMember(familyId, user);
  const { myDiets } = useDiets(familyId, user?.id);
  const { alerts: recallAlerts, dismiss: dismissRecall } = useRecalls(familyId);
  const { toast } = useToast();
  const [recipes, setRecipes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [addOpen, setAddOpen] = useState(false);
  const [findOpen, setFindOpen] = useState(false);
  const [dietOnly, setDietOnly] = useState(false);
  const [matchMode, setMatchMode] = useState("off"); // "off" | "one" | "all"
  const [selectedCategories, setSelectedCategories] = useState([]);
  const [items, setItems] = useState([]);
  const [itemLikes, setItemLikes] = useState([]);
  const [suggestions, setSuggestions] = useState([]);
  const [visibleCount, setVisibleCount] = useState(30);
  const [sortMode, setSortMode] = useState("newest");
  const [shareRecipe, setShareRecipe] = useState(null);
  const [autoFindOpen, setAutoFindOpen] = useState(false);
  const [autoFindSignal, setAutoFindSignal] = useState(0);

  useEffect(() => {
    if (!familyId) return;
    Promise.all([
      base44.entities.GroceryItem.filter({ family_id: familyId }),
      base44.entities.Reaction.filter({ family_id: familyId, target_type: "item" }),
    ]).then(([its, rx]) => {
      setItems(its);
      setItemLikes((rx || []).filter((r) => r.reaction === "like"));
    }).catch(() => {});
  }, [familyId]);

  // userId -> Set of lowercased liked item names
  const likedNamesByUser = useMemo(() => {
    const itemById = {};
    items.forEach((i) => { itemById[i.id] = i; });
    const map = {};
    itemLikes.forEach((r) => {
      const item = itemById[r.target_id];
      if (!item || !item.name) return;
      if (!map[r.created_by_id]) map[r.created_by_id] = new Set();
      map[r.created_by_id].add(item.name.toLowerCase());
    });
    return map;
  }, [items, itemLikes]);

  const allLikedNames = useMemo(() => {
    const s = new Set();
    Object.values(likedNamesByUser).forEach((set) => set.forEach((n) => s.add(n)));
    return s;
  }, [likedNamesByUser]);

  const recipeMatchesLikes = (recipe, mode) => {
    const ings = (recipe.ingredients || []).map((i) => (i || "").toLowerCase());
    const hasName = (name) => ings.some((i) => i.includes(name) || name.includes(i));
    if (mode === "one") return [...allLikedNames].some(hasName);
    const users = Object.keys(likedNamesByUser);
    if (users.length === 0) return false;
    return users.every((u) => [...likedNamesByUser[u]].some(hasName));
  };

  const load = async () => {
    if (!familyId) return;
    setLoading(true);
    try {
      const data = await base44.entities.Recipe.filter({ family_id: familyId }, "-created_date");
      setRecipes(data);
    } catch (e) {
      toast({ title: "Could not load recipes", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  const loadSuggestions = async () => {
    if (!familyId) return;
    try {
      const data = await base44.entities.RecipeSuggestion.filter({ family_id: familyId, status: "active" }, "-created_date");
      setSuggestions(data);
    } catch (e) {}
  };

  useEffect(() => { load(); loadSuggestions(); }, [familyId]);

  useEffect(() => {
    const handler = () => { load(); loadSuggestions(); reloadRatings(); };
    window.addEventListener("app:refresh", handler);
    return () => window.removeEventListener("app:refresh", handler);
  }, [familyId]);

  useEffect(() => { setVisibleCount(30); }, [query, matchMode, selectedCategories, sortMode]);

  const handleRequest = async (recipe) => {
    const ings = (recipe.ingredients || []).filter((i) => i && i.trim());
    if (ings.length === 0) {
      toast({ title: "This recipe has no ingredients to add", variant: "destructive" });
      return;
    }
    toast({ title: `Adding ${ings.length} ingredient${ings.length > 1 ? "s" : ""} from "${recipe.title}"…` });
    try {
      await base44.entities.GroceryItem.bulkCreate(
        ings.map((ing) => ({
          name: ing.trim(),
          family_id: familyId,
          quantity: 0,
          unit: "units",
          category: "Other",
          recipe_title: recipe.title,
          requested_by_name: user?.full_name || user?.email || "",
          on_shopping_list: true,
        }))
      );
      toast({ title: `Added ${ings.length} ingredient${ings.length > 1 ? "s" : ""} from "${recipe.title}" to your shopping list` });
    } catch (e) {
      toast({ title: "Could not request recipe — ingredients not added", variant: "destructive" });
    }
  };

  const handleSuggest = async (recipe) => {
    try {
      await base44.entities.RecipeSuggestion.create({
        family_id: familyId,
        recipe_id: recipe.id,
        recipe_title: recipe.title,
        suggested_by_name: user?.full_name || user?.email || "",
        suggested_by_id: user?.id || "",
        status: "active",
      });
      toast({ title: `Suggested "${recipe.title}" to your family` });
      loadSuggestions();
    } catch (e) {
      toast({ title: "Could not suggest recipe", variant: "destructive" });
    }
  };

  const handleShopSuggestion = async (recipe, suggestionId) => {
    await handleRequest(recipe);
    try {
      await base44.entities.RecipeSuggestion.update(suggestionId, { status: "shopped" });
      loadSuggestions();
    } catch (e) {}
  };

  const handleDeleteSuggestion = async (suggestion) => {
    try {
      await base44.entities.RecipeSuggestion.delete(suggestion.id);
      setSuggestions((prev) => prev.filter((s) => s.id !== suggestion.id));
      toast({ title: "Suggestion removed" });
    } catch (e) {
      toast({ title: "Could not delete that suggestion", variant: "destructive" });
    }
  };

  const handleRate = async (recipe, value) => {
    try {
      await rate(recipe, value, actingMember);
    } catch (e) {
      toast({ title: "Could not save your rating", variant: "destructive" });
    }
  };

  const handleDelete = async (recipe) => {
    try {
      await base44.entities.Recipe.delete(recipe.id);
      setRecipes((prev) => prev.filter((r) => r.id !== recipe.id));
      toast({ title: "Recipe removed" });
    } catch (e) {
      toast({ title: "Could not delete", variant: "destructive" });
    }
  };

  const likeUserCount = Object.keys(likedNamesByUser).length;
  const likeItemCount = allLikedNames.size;

  // Map lowercased ingredient names -> grocery category, and collect categories present in pantry
  const nameToCategory = useMemo(() => {
    const map = {};
    items.forEach((i) => {
      if (i.name) map[i.name.toLowerCase()] = normalizeCategory(i.category) || "Other";
    });
    return map;
  }, [items]);

  const pantryCategories = useMemo(() => {
    const set = new Set(Object.values(nameToCategory));
    return [...set].sort();
  }, [nameToCategory]);

  // Recipe title (lowercased) -> family members who requested its ingredients
  const requestersByRecipe = useMemo(() => {
    const map = {};
    items.forEach((i) => {
      if (!i.recipe_title || !i.requested_by_name) return;
      i.recipe_title.split(",").forEach((t) => {
        const key = t.trim().toLowerCase();
        if (!key) return;
        (map[key] = map[key] || new Set()).add(i.requested_by_name);
      });
    });
    return map;
  }, [items]);

  const requestersFor = (recipe) => [
    ...(requestersByRecipe[(recipe.title || "").trim().toLowerCase()] || []),
  ];

  const recipeCategories = (recipe) => {
    const cats = new Set();
    (recipe.ingredients || []).forEach((ing) => {
      const key = (ing || "").toLowerCase();
      if (nameToCategory[key]) cats.add(nameToCategory[key]);
    });
    return cats;
  };

  const toggleCategory = (cat) => {
    setSelectedCategories((prev) =>
      prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat]
    );
  };

  const clearFilters = () => {
    setSelectedCategories([]);
    setMatchMode("off");
  };

  const filtered = recipes.filter((r) => {
    // Every word in the query must appear somewhere in the title or ingredients.
    const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
    const haystack = [r.title || "", ...(r.ingredients || [])].join(" ").toLowerCase();
    const matchesQuery = terms.every((t) => haystack.includes(t));
    const matchesLikes = matchMode === "off" || recipeMatchesLikes(r, matchMode);
    const matchesCategory =
      selectedCategories.length === 0 ||
      selectedCategories.some((c) => recipeCategories(r).has(c));
    const fitsDiets =
      !dietOnly ||
      dietConflicts(myDiets, r.title, (r.ingredients || []).join(" ")).length === 0;
    return matchesQuery && matchesLikes && matchesCategory && fitsDiets;
  });

  // Collective stats per recipe: family star ratings plus like/dislike votes.
  const sortStats = useMemo(() => {
    const map = {};
    const ensure = (id) => (map[id] = map[id] || { ratingTotal: 0, ratingCount: 0, likes: 0, dislikes: 0 });
    ratings.forEach((r) => {
      const s = ensure(r.recipe_id);
      s.ratingTotal += Number(r.rating) || 0;
      s.ratingCount += 1;
    });
    reactions.forEach((r) => {
      const s = ensure(r.target_id);
      if (r.reaction === "like") s.likes += 1;
      else if (r.reaction === "dislike") s.dislikes += 1;
    });
    return map;
  }, [ratings, reactions]);

  const ordered = useMemo(() => {
    if (sortMode === "newest") return filtered;
    const stats = (id) => sortStats[id] || { ratingTotal: 0, ratingCount: 0, likes: 0, dislikes: 0 };
    const avg = (id) => {
      const s = stats(id);
      return s.ratingCount ? s.ratingTotal / s.ratingCount : null;
    };
    const list = [...filtered];
    const byRating = (dir) => (a, b) => {
      const ra = avg(a.id);
      const rb = avg(b.id);
      if (ra === null && rb === null) return 0;
      if (ra === null) return 1;
      if (rb === null) return -1;
      return dir * (ra - rb) || stats(b.id).ratingCount - stats(a.id).ratingCount;
    };
    if (sortMode === "rating_desc") list.sort(byRating(-1));
    else if (sortMode === "rating_asc") list.sort(byRating(1));
    else if (sortMode === "popular") {
      list.sort((a, b) => {
        const sa = stats(a.id);
        const sb = stats(b.id);
        return sb.likes - sa.likes || (sb.likes - sb.dislikes) - (sa.likes - sa.dislikes);
      });
    } else if (sortMode === "voted") {
      list.sort((a, b) => {
        const sa = stats(a.id);
        const sb = stats(b.id);
        const totalA = sa.likes + sa.dislikes + sa.ratingCount;
        const totalB = sb.likes + sb.dislikes + sb.ratingCount;
        return totalB - totalA;
      });
    }
    return list;
  }, [filtered, sortMode, sortStats]);

  // A recipe is flagged when a recalled product appears in its title or ingredients.
  const recallForRecipe = (recipe) => {
    const text = [recipe.title, ...(recipe.ingredients || [])].join(" ").toLowerCase();
    return recallAlerts.find((a) => {
      const key = (a.item_name || "").toLowerCase().trim();
      return key.length >= 3 && text.includes(key);
    });
  };

  const activeFilterCount = selectedCategories.length + (matchMode !== "off" ? 1 : 0);

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <div>
          <h1 className="font-heading text-xl sm:text-2xl font-semibold">Recipes</h1>
          <p className="text-xs sm:text-sm text-muted-foreground">Recipes your family has collected.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            onClick={() => setAutoFindOpen((v) => !v)}
            aria-expanded={autoFindOpen}
            className="w-full sm:w-auto bg-green-600 text-white border-green-600 hover:bg-green-700 hover:text-white"
          >
            <Sparkles className="w-4 h-4 mr-1" />
            <span>Auto Find</span>
            {activeFilterCount > 0 && (
              <span className="ml-1 rounded-full bg-white text-green-700 text-xs px-1.5 py-0.5">
                {activeFilterCount}
              </span>
            )}
            <ChevronDown className={`w-4 h-4 ml-1 transition-transform ${autoFindOpen ? "rotate-180" : ""}`} />
          </Button>
          <Button onClick={() => setFindOpen(true)} className="w-full sm:w-auto px-4 bg-orange-600 text-white border-orange-600 hover:bg-orange-700 hover:text-white">
            <Sparkles className="w-4 h-4 mr-1" />
            <span>Find recipes</span>
          </Button>
          <Button onClick={() => setAddOpen(true)} className="w-full sm:w-auto">
            <Plus className="w-4 h-4 mr-1" /> Add recipe
          </Button>
        </div>
        {autoFindOpen && (
          <RecipeFilters
            categories={pantryCategories}
            selectedCategories={selectedCategories}
            onToggleCategory={toggleCategory}
            matchMode={matchMode}
            onMatchModeChange={setMatchMode}
            likeUserCount={likeUserCount}
            likeItemCount={likeItemCount}
            onClear={clearFilters}
            activeCount={activeFilterCount}
            onSearch={() => {
              setAutoFindSignal((n) => n + 1);
              setAutoFindOpen(false);
            }}
          />
        )}
      </div>

      <div className="relative rounded-lg border border-border bg-card p-2">
        <Search className="absolute left-5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search recipes or ingredients…" className="pl-9 bg-card border-0 shadow-none focus-visible:ring-0" />
      </div>

      <ActingAsBar minors={minors} actingId={actingId} onChange={setActingId} />

      {myDiets.length > 0 && (
        <button
          type="button"
          onClick={() => setDietOnly((v) => !v)}
          className={`inline-flex items-center gap-2 self-start rounded-full border px-3 py-1.5 text-xs sm:text-sm transition-colors min-h-[44px] ${
            dietOnly
              ? "bg-primary text-primary-foreground border-primary"
              : "bg-card text-muted-foreground border-border hover:text-foreground"
          }`}
        >
          <Salad className="w-4 h-4" />
          {dietOnly ? "Showing recipes that fit my diets" : "Only recipes that fit my diets"}
        </button>
      )}

      <div>
        <div className="space-y-6">
          {matchMode !== "off" && (
            <RecipeSuggestions
              likedNames={allLikedNames}
              matchMode={matchMode}
              familyId={familyId}
              onSaved={load}
              searchSignal={autoFindSignal}
            />
          )}

          <FamilyRecipeSuggestions
            familyId={familyId}
            likedNames={allLikedNames}
            onSaved={() => { load(); reloadReactions(); }}
          />

          <SuggestionBoard
            suggestions={suggestions}
            familyId={familyId}
            userId={user?.id}
            recipes={recipes}
            onShop={handleShopSuggestion}
            onDelete={handleDeleteSuggestion}
          />

          <div className="flex justify-end">
            <RecipeSortSelect value={sortMode} onChange={setSortMode} />
          </div>

          {loading ? (
            <div className="space-y-3">
              {[0, 1, 2].map((i) => <div key={i} className="h-24 rounded-2xl bg-muted animate-pulse" />)}
            </div>
          ) : filtered.length === 0 ? (
            <div className="text-center py-16 border border-dashed border-border rounded-2xl">
              <p className="text-muted-foreground">
                {matchMode !== "off" && likeItemCount > 0
                  ? "No recipes match the family's likes yet."
                  : matchMode !== "off"
                  ? "No likes yet — tap the thumbs-up on pantry items first."
                  : selectedCategories.length > 0
                  ? "No recipes use ingredients from the selected categories."
                  : query
                  ? "No recipes match your search."
                  : "No recipes yet. Add your first recipe."}
              </p>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 gap-4">
                {ordered.slice(0, visibleCount).map((recipe) => (
                  <RecipeCard
                    key={recipe.id}
                    recipe={recipe}
                    counts={countsFor(recipe.id, actingMember)}
                    onReact={(r) => react(recipe.id, r, actingMember)}
                    rating={ratingFor(recipe.id, actingMember)}
                    onRate={(value) => handleRate(recipe, value)}
                    onDelete={() => handleDelete(recipe)}
                    onRequest={() => handleRequest(recipe)}
                    onSuggest={() => handleSuggest(recipe)}
                    onShare={() => setShareRecipe(recipe)}
                    requestedBy={requestersFor(recipe)}
                    alreadySuggested={suggestions.some((s) => s.recipe_id === recipe.id)}
                    dietConflicts={dietConflicts(myDiets, recipe.title, (recipe.ingredients || []).join(" ")).map((d) => d.name)}
                    recall={recallForRecipe(recipe)}
                    onDismissRecall={dismissRecall}
                  />
                ))}
              </div>

              {ordered.length > visibleCount && (
                <div className="flex justify-center pt-2">
                  <Button variant="outline" onClick={() => setVisibleCount((c) => c + 30)}>
                    Load more ({ordered.length - visibleCount} remaining)
                  </Button>
                </div>
              )}
            </>
          )}

        </div>
      </div>

      <FindRecipesDialog
        open={findOpen}
        onOpenChange={setFindOpen}
        familyId={familyId}
        onImported={load}
      />

      <AddRecipeDialog
        open={addOpen}
        onOpenChange={setAddOpen}
        familyId={familyId}
        onAdded={() => { load(); reloadReactions(); }}
      />

      <ShareRecipeDialog
        open={!!shareRecipe}
        onOpenChange={(o) => { if (!o) setShareRecipe(null); }}
        recipe={shareRecipe}
        familyId={familyId}
      />
    </div>
  );
}