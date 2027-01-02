import React, { useEffect, useMemo, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { ArrowLeft, ShieldOff, ThumbsUp, ThumbsDown, ShieldAlert, ChefHat, CalendarDays } from "lucide-react";
import { useToast } from "@/components/ui/use-toast";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import SharedReactionList from "@/components/share/SharedReactionList";
import SharedAllergyList from "@/components/share/SharedAllergyList";
import SharedRecipeList from "@/components/share/SharedRecipeList";
import SharedEventList from "@/components/share/SharedEventList";
import SharedFamilyRecipeSearch from "@/components/share/SharedFamilyRecipeSearch";

export default function SharedFamily() {
  const { familyId } = useParams();
  const { user } = useCurrentUser();
  const { toast } = useToast();
  const navigate = useNavigate();
  const myFam = user?.family_id;

  const [family, setFamily] = useState(null);
  const [likes, setLikes] = useState([]);
  const [dislikes, setDislikes] = useState([]);
  const [allergies, setAllergies] = useState([]);
  const [recipes, setRecipes] = useState([]);
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [allowed, setAllowed] = useState(false);

  // Their pantry likes, and everything they avoid (disliked items plus allergies).
  const likedNames = useMemo(
    () => new Set(likes.filter((l) => l.target_type === "item").map((l) => l.name).filter(Boolean)),
    [likes]
  );
  const avoidNames = useMemo(
    () => new Set([
      ...dislikes.filter((d) => d.target_type === "item").map((d) => d.name),
      ...allergies.map((a) => a.item_name),
    ].filter(Boolean)),
    [dislikes, allergies]
  );

  useEffect(() => {
    let active = true;
    (async () => {
      if (!myFam || !familyId) return;
      try {
        const res = await base44.functions.invoke('getSharedFamily', { family_id: familyId });
        const data = res.data;
        if (!data?.allowed) { setAllowed(false); return; }
        setAllowed(true);
        if (!active) return;
        setFamily(data.family);
        setLikes(data.likes || []);
        setDislikes(data.dislikes || []);
        setAllergies(data.allergies || []);
        setRecipes(data.recipes || []);
        setEvents(data.events || []);
      } catch {}
      finally {
        if (active) setLoading(false);
      }
    })();
    return () => { active = false; };
  }, [myFam, familyId]);

  const copyRecipe = async (r) => {
    if (r.already_saved) return;
    try {
      await base44.entities.Recipe.create({
        title: r.title, ingredients: r.ingredients || [], instructions: r.instructions || "",
        image_url: r.image_url || "", source: r.source || "Shared", family_id: myFam,
      });
      setRecipes((prev) => prev.map((x) => (x.id === r.id ? { ...x, already_saved: true } : x)));
      toast({ title: `Copied ${r.title} to your recipes` });
    } catch {
      toast({ title: "Copy failed", variant: "destructive" });
    }
  };

  if (loading) {
    return <div className="flex justify-center py-20"><div className="w-8 h-8 border-4 border-muted border-t-primary rounded-full animate-spin" /></div>;
  }

  if (!allowed) {
    return (
      <div className="max-w-md mx-auto text-center py-20 space-y-4">
        <ShieldOff className="w-10 h-10 mx-auto text-muted-foreground" />
        <h1 className="font-heading text-xl font-semibold">Not sharing with this family</h1>
        <p className="text-sm text-muted-foreground">You don't have an active sharing connection with this family.</p>
        <Button variant="outline" onClick={() => navigate("/family")}>Back to Family</Button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" onClick={() => navigate("/family")}>
          <ArrowLeft className="w-5 h-5" />
        </Button>
        <div>
          <h1 className="font-heading text-2xl font-semibold">{family?.name || "Shared family"}</h1>
          <p className="text-sm text-muted-foreground">Their tastes, allergies, recipes and upcoming events</p>
        </div>
      </div>

      <Tabs defaultValue="likes">
        <TabsList className="flex flex-wrap h-auto justify-start gap-1">
          <TabsTrigger value="likes"><ThumbsUp className="w-4 h-4 mr-1" /> Likes ({likes.length})</TabsTrigger>
          <TabsTrigger value="dislikes"><ThumbsDown className="w-4 h-4 mr-1" /> Dislikes ({dislikes.length})</TabsTrigger>
          <TabsTrigger value="allergies"><ShieldAlert className="w-4 h-4 mr-1" /> Allergies ({allergies.length})</TabsTrigger>
          <TabsTrigger value="recipes"><ChefHat className="w-4 h-4 mr-1" /> Recipes ({recipes.length})</TabsTrigger>
          <TabsTrigger value="events"><CalendarDays className="w-4 h-4 mr-1" /> Events ({events.length})</TabsTrigger>
        </TabsList>

        <div className="mt-4">
          <SharedFamilyRecipeSearch
            familyId={myFam}
            targetFamilyId={familyId}
            familyName={family?.name}
            likedNames={likedNames}
            avoidNames={avoidNames}
          />
        </div>

        <TabsContent value="likes" className="mt-4">
          <SharedReactionList items={likes} kind="like" />
        </TabsContent>
        <TabsContent value="dislikes" className="mt-4">
          <SharedReactionList items={dislikes} kind="dislike" />
        </TabsContent>
        <TabsContent value="allergies" className="mt-4">
          <SharedAllergyList items={allergies} />
        </TabsContent>
        <TabsContent value="recipes" className="mt-4">
          <SharedRecipeList recipes={recipes} onCopy={copyRecipe} />
        </TabsContent>
        <TabsContent value="events" className="mt-4">
          <SharedEventList events={events} />
        </TabsContent>
      </Tabs>
    </div>
  );
}