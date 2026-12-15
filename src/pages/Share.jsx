import React, { useEffect, useMemo, useState } from "react";
import { base44 } from "@/api/base44Client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ThumbsUp, ThumbsDown, AlertTriangle } from "lucide-react";
import { useToast } from "@/components/ui/use-toast";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import TasteScopePicker from "@/components/share/TasteScopePicker";
import ShareWithFriendsCard from "@/components/share/ShareWithFriendsCard";
import ReceivedShares from "@/components/share/ReceivedShares";
import SharedMealCalendars from "@/components/share/SharedMealCalendars";
import SuggestRecipeCard from "@/components/share/SuggestRecipeCard";
import { buildTasteSummary } from "@/lib/shareText";

const lower = (value) => (value || "").trim().toLowerCase();
const nameMatches = (flag, names) => names.filter(Boolean).map(lower).includes(lower(flag.member_name));

export default function Share() {
  const { user } = useCurrentUser();
  const { toast } = useToast();
  const [items, setItems] = useState([]);
  const [recipes, setRecipes] = useState([]);
  const [reactions, setReactions] = useState([]);
  const [allergyFlags, setAllergyFlags] = useState([]);
  const [members, setMembers] = useState([]);
  const [minors, setMinors] = useState([]);
  const [scope, setScope] = useState({ type: "me", memberKey: "" });
  const [loading, setLoading] = useState(true);
  const [received, setReceived] = useState([]);

  useEffect(() => {
    if (!user?.family_id) return;
    let active = true;
    Promise.all([
      base44.entities.GroceryItem.filter({ family_id: user.family_id }),
      base44.entities.Recipe.filter({ family_id: user.family_id }),
      base44.entities.Reaction.filter({ family_id: user.family_id }),
      base44.entities.AllergyFlag.filter({ family_id: user.family_id }, "-created_date"),
    ]).then(([i, r, rx, flags]) => {
      if (active) {
        setItems(i);
        setRecipes(r);
        setReactions(rx);
        setAllergyFlags(Array.isArray(flags) ? flags : (flags?.items || []));
        setLoading(false);
      }
    }).catch(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [user?.family_id]);

  // Family members you can share for: other accounts plus kid profiles.
  useEffect(() => {
    if (!user?.family_id) return;
    let active = true;
    base44.entities.User.filter({ family_id: user.family_id })
      .then((res) => { if (active) setMembers(Array.isArray(res) ? res : (res?.items || [])); })
      .catch(() => {});
    base44.entities.MinorProfile.filter({ family_id: user.family_id }, { sort: "name", limit: 50 })
      .then((page) => { if (active) setMinors(page.items || []); })
      .catch(() => {});
    return () => { active = false; };
  }, [user?.family_id]);

  const memberOptions = useMemo(() => [
    ...members
      .filter((m) => m.id !== user?.id)
      .map((m) => ({
        key: `user:${m.id}`,
        id: m.id,
        kind: "user",
        name: m.display_name || m.full_name || m.email || "Family member",
        record: m,
      })),
    ...minors.map((m) => ({ key: `minor:${m.id}`, id: m.id, kind: "minor", name: m.name, record: m })),
  ], [members, minors, user?.id]);

  useEffect(() => {
    if (scope.type === "member" && !memberOptions.some((m) => m.key === scope.memberKey)) {
      setScope({ type: "me", memberKey: "" });
    }
  }, [memberOptions, scope.type, scope.memberKey]);

  const loadReceived = () => {
    if (!user?.id) return;
    base44.entities.ShareNote.filter({ recipient_id: user.id }, "-created_date", 20)
      .then((res) => setReceived(Array.isArray(res) ? res : (res?.items || [])))
      .catch(() => {});
  };

  useEffect(() => { loadReceived(); }, [user?.id]);

  const deleteReceived = (note) => {
    base44.entities.ShareNote.delete(note.id)
      .then(() => setReceived((prev) => prev.filter((n) => n.id !== note.id)))
      .catch(() => toast({ title: "Couldn't remove that share", variant: "destructive" }));
  };

  const selectedMember = scope.type === "member"
    ? memberOptions.find((m) => m.key === scope.memberKey) || null
    : null;

  // The likes, dislikes and allergy flags that belong to the chosen scope.
  const scoped = useMemo(() => {
    let scopedReactions = reactions;
    let avoid = allergyFlags;

    if (scope.type === "me") {
      const myNames = [user?.display_name, user?.full_name];
      scopedReactions = reactions.filter((r) => r.created_by_id === user?.id && !r.member_id);
      avoid = allergyFlags.filter((f) => !f.member_name || nameMatches(f, myNames));
    } else if (selectedMember?.kind === "user") {
      const names = [selectedMember.record?.display_name, selectedMember.record?.full_name, selectedMember.name];
      scopedReactions = reactions.filter(
        (r) => r.created_by_id === selectedMember.id && !r.member_id
      );
      avoid = allergyFlags.filter((f) =>
        f.member_name ? nameMatches(f, names) : f.created_by_id === selectedMember.id
      );
    } else if (selectedMember?.kind === "minor") {
      scopedReactions = reactions.filter((r) => r.member_id === selectedMember.id);
      avoid = allergyFlags.filter((f) => nameMatches(f, [selectedMember.name]));
    }

    const idsFor = (reaction, targetType) => new Set(
      scopedReactions
        .filter((r) => r.reaction === reaction && r.target_type === targetType)
        .map((r) => r.target_id)
    );
    const likeItems = idsFor("like", "item");
    const likeRecipes = idsFor("like", "recipe");
    const dislikeItems = idsFor("dislike", "item");
    const dislikeRecipes = idsFor("dislike", "recipe");

    return {
      likes: {
        items: items.filter((i) => likeItems.has(i.id)),
        recipes: recipes.filter((r) => likeRecipes.has(r.id)),
      },
      dislikes: {
        items: items.filter((i) => dislikeItems.has(i.id)),
        recipes: recipes.filter((r) => dislikeRecipes.has(r.id)),
      },
      avoid,
    };
  }, [scope.type, selectedMember, reactions, allergyFlags, items, recipes, user?.id, user?.display_name, user?.full_name]);

  const isMe = scope.type === "me";
  const familyLabel = user?.family_name || "Our family";
  const scopeName = scope.type === "family"
    ? familyLabel
    : selectedMember
    ? selectedMember.name
    : user?.full_name || user?.email || "You";
  const scopeLabel = isMe ? "Your" : `${scopeName}'s`;

  const summary = useMemo(() => buildTasteSummary({
    user,
    likes: scoped.likes,
    dislikes: scoped.dislikes,
    avoid: scoped.avoid,
    name: scope.type === "family" ? familyLabel : selectedMember ? scopeName : undefined,
    neutral: !isMe,
    heading: scope.type === "family" ? `${familyLabel}'s shared tastes` : undefined,
  }), [scoped, user, scope.type, selectedMember, scopeName, familyLabel, isMe]);

  const tasteTitle = `${scopeName}'s likes & dislikes`;

  return (
    <div className="space-y-6 max-w-2xl mx-auto">
      <div>
        <h1 className="font-heading text-2xl font-semibold">Share your likes & dislikes</h1>
        <p className="text-sm text-muted-foreground">Send what you love (and don't) to anyone — on the app, by email, or by text.</p>
      </div>

      <TasteScopePicker
        scope={scope}
        onChange={setScope}
        members={memberOptions}
        familyName={user?.family_name}
      />

      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2"><ThumbsUp className="w-4 h-4" /> {scopeLabel} likes</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {loading ? (
            <div className="h-24 rounded-xl bg-muted animate-pulse" />
          ) : scoped.likes.items.length === 0 && scoped.likes.recipes.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              {isMe
                ? "You haven't liked anything yet. Tap the thumbs-up on items and recipes to build your shareable list."
                : `${scopeName} hasn't liked anything yet.`}
            </p>
          ) : (
            <div className="grid sm:grid-cols-2 gap-3 text-sm">
              <div>
                <div className="font-medium mb-1">Items ({scoped.likes.items.length})</div>
                <ul className="text-muted-foreground space-y-0.5">
                  {scoped.likes.items.map((i) => <li key={i.id}>• {i.name}</li>)}
                </ul>
              </div>
              <div>
                <div className="font-medium mb-1">Recipes ({scoped.likes.recipes.length})</div>
                <ul className="text-muted-foreground space-y-0.5">
                  {scoped.likes.recipes.map((r) => <li key={r.id}>• {r.title}</li>)}
                </ul>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2"><ThumbsDown className="w-4 h-4" /> {scopeLabel} dislikes & allergies</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {loading ? (
            <div className="h-24 rounded-xl bg-muted animate-pulse" />
          ) : scoped.dislikes.items.length === 0 && scoped.dislikes.recipes.length === 0 && scoped.avoid.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              {isMe
                ? "Nothing on your avoid list yet. Tap the thumbs-down on items and recipes, or flag an allergy, to build your shareable list."
                : `Nothing on ${scopeName}'s avoid list yet.`}
            </p>
          ) : (
            <div className="space-y-4 text-sm">
              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <div className="font-medium mb-1">Items ({scoped.dislikes.items.length})</div>
                  <ul className="text-muted-foreground space-y-0.5">
                    {scoped.dislikes.items.map((i) => <li key={i.id}>• {i.name}</li>)}
                  </ul>
                </div>
                <div>
                  <div className="font-medium mb-1">Recipes ({scoped.dislikes.recipes.length})</div>
                  <ul className="text-muted-foreground space-y-0.5">
                    {scoped.dislikes.recipes.map((r) => <li key={r.id}>• {r.title}</li>)}
                  </ul>
                </div>
              </div>

              <div>
                <div className="font-medium mb-1">Allergies & sensitivities ({scoped.avoid.length})</div>
                {scoped.avoid.length === 0 ? (
                  <p className="text-muted-foreground">None flagged.</p>
                ) : (
                  <ul className="space-y-1.5">
                    {scoped.avoid.map((f) => (
                      <li key={f.id} className="flex items-start gap-2">
                        <AlertTriangle className="w-4 h-4 mt-0.5 text-amber-600 shrink-0" />
                        <span>
                          <span className="font-medium">{f.item_name}</span>
                          <span className="text-muted-foreground">
                            {" · "}{f.flag_type}{f.severity ? ` · ${f.severity}` : ""}{f.member_name ? ` · ${f.member_name}` : ""}
                          </span>
                          {f.notes && <span className="block text-xs text-muted-foreground">{f.notes}</span>}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      <SharedMealCalendars />

      <SuggestRecipeCard
        familyId={user?.family_id}
        recipes={recipes}
        likedRecipeIds={reactions
          .filter((r) => r.target_type === "recipe" && r.reaction === "like")
          .map((r) => r.target_id)}
      />

      <ShareWithFriendsCard
        recipes={recipes}
        summary={summary}
        tasteTitle={tasteTitle}
        senderName={user?.full_name || user?.email || "Your family"}
        familyName={user?.family_name}
        onSent={loadReceived}
      />

      <ReceivedShares notes={received} onDelete={deleteReceived} />
    </div>
  );
}