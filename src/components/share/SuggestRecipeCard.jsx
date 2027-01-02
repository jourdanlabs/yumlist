import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AlertTriangle, ChefHat, Heart, Loader2, Send, Users } from "lucide-react";
import { useToast } from "@/components/ui/use-toast";
import { ingredientMatch, ingredientMatchesLiked } from "@/lib/ingredientMatch";

export default function SuggestRecipeCard({ familyId, recipes = [], likedRecipeIds = [] }) {
  const { toast } = useToast();
  const [families, setFamilies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [targetFamily, setTargetFamily] = useState("");
  const [recipeId, setRecipeId] = useState("");
  const [sending, setSending] = useState(false);
  const [avoidNames, setAvoidNames] = useState(null);

  useEffect(() => {
    if (!familyId) return;
    let active = true;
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
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => { active = false; };
  }, [familyId]);

  // The chosen family's dislikes and allergies, so the recipe can be checked before sending.
  useEffect(() => {
    if (!targetFamily) { setAvoidNames(null); return; }
    let active = true;
    setAvoidNames(null);
    base44.functions.invoke("getSharedFamily", { family_id: targetFamily })
      .then((res) => {
        if (!active) return;
        const data = res.data || {};
        const names = new Set();
        if (data.allowed) {
          (data.dislikes || []).forEach((d) => { if (d.name) names.add(d.name.toLowerCase()); });
          (data.allergies || []).forEach((a) => { if (a.item_name) names.add(a.item_name.toLowerCase()); });
        }
        setAvoidNames(names);
      })
      .catch(() => { if (active) setAvoidNames(new Set()); });
    return () => { active = false; };
  }, [targetFamily]);

  const liked = new Set(likedRecipeIds);
  const sortedRecipes = [...recipes].sort((a, b) => Number(liked.has(b.id)) - Number(liked.has(a.id)));
  const targetName = families.find((f) => f.id === targetFamily)?.name;
  const selectedRecipe = recipes.find((r) => r.id === recipeId) || null;
  const avoid = selectedRecipe && avoidNames
    ? ingredientMatch(selectedRecipe.ingredients, avoidNames)
    : null;
  const clashes = selectedRecipe && avoidNames
    ? (selectedRecipe.ingredients || []).filter((ing) => ingredientMatchesLiked(ing, avoidNames))
    : [];

  const send = async () => {
    if (!targetFamily || !recipeId) {
      toast({ title: "Pick a family and a recipe first", variant: "destructive" });
      return;
    }
    setSending(true);
    try {
      const res = await base44.functions.invoke("suggestRecipeToFamily", {
        recipe_id: recipeId,
        to_family_id: targetFamily,
      });
      if (res.data?.duplicate) {
        toast({ title: "Already suggested", description: `That recipe is already waiting for ${targetName}.` });
      } else {
        toast({ title: `Suggested to ${targetName}` });
        setRecipeId("");
      }
    } catch (e) {
      toast({
        title: "Could not send that suggestion",
        description: e?.response?.data?.error || e?.message,
        variant: "destructive",
      });
    } finally {
      setSending(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base flex items-center gap-2">
          <ChefHat className="w-4 h-4" /> Suggest a recipe to another family
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {loading ? (
          <div className="h-20 rounded-xl bg-muted animate-pulse" />
        ) : families.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Connect with another family first, then you can send them recipes you love.{" "}
            <Link to="/family" className="text-primary hover:underline">Go to Family</Link>
          </p>
        ) : (
          <>
            <p className="text-sm text-muted-foreground">
              Send one of your recipes to a family you share with. They'll see how well it matches their likes.
            </p>

            <div className="space-y-2">
              <Label className="flex items-center gap-2"><Users className="w-4 h-4" /> Family</Label>
              <Select value={targetFamily} onValueChange={setTargetFamily}>
                <SelectTrigger>
                  <SelectValue placeholder="Choose a family" />
                </SelectTrigger>
                <SelectContent>
                  {families.map((f) => (
                    <SelectItem key={f.id} value={f.id}>{f.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label className="flex items-center gap-2"><ChefHat className="w-4 h-4" /> Recipe</Label>
              <Select value={recipeId} onValueChange={setRecipeId}>
                <SelectTrigger>
                  <SelectValue placeholder="Choose a recipe" />
                </SelectTrigger>
                <SelectContent>
                  {sortedRecipes.map((r) => (
                    <SelectItem key={r.id} value={r.id}>
                      {liked.has(r.id) ? "♥ " : ""}{r.title}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {recipes.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  You don't have any recipes yet. <Link to="/recipes" className="text-primary hover:underline">Add one</Link> to suggest it.
                </p>
              ) : (
                <p className="text-xs text-muted-foreground flex items-center gap-1">
                  <Heart className="w-3.5 h-3.5 text-rose-500" /> Recipes your family liked are listed first.
                </p>
              )}
            </div>

            {selectedRecipe && avoidNames && (
              avoid.matched > 0 ? (
                <div className="rounded-lg border border-red-300 bg-red-50 dark:bg-red-950/30 p-3 space-y-1">
                  <div className="flex items-center gap-2 text-sm font-medium text-red-800 dark:text-red-200">
                    <AlertTriangle className="w-4 h-4" /> {avoid.percent}% dislike or allergy match
                  </div>
                  <p className="text-xs text-red-700 dark:text-red-300">
                    {avoid.matched} of {avoid.total} ingredients are on {targetName}'s avoid list.
                  </p>
                  <ul className="text-xs text-red-700 dark:text-red-300 list-disc pl-4 space-y-0.5">
                    {clashes.map((ing, i) => <li key={i}>{ing}</li>)}
                  </ul>
                </div>
              ) : (
                <p className="text-xs text-muted-foreground">
                  None of the ingredients are on {targetName}'s dislike or allergy list.
                </p>
              )
            )}

            <Button className="w-full" onClick={send} disabled={sending || !targetFamily || !recipeId}>
              {sending ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Send className="w-4 h-4 mr-2" />}
              {sending ? "Sending…" : "Send suggestion"}
            </Button>
          </>
        )}
      </CardContent>
    </Card>
  );
}