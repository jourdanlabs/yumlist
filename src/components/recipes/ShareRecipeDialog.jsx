import React, { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Loader2, Send } from "lucide-react";
import { useToast } from "@/components/ui/use-toast";

export default function ShareRecipeDialog({ open, onOpenChange, recipe, familyId }) {
  const { toast } = useToast();
  const [families, setFamilies] = useState([]);
  const [loading, setLoading] = useState(false);
  const [targetFamily, setTargetFamily] = useState("");
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (!open || !familyId) return;
    let active = true;
    setLoading(true);
    setTargetFamily("");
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
  }, [open, familyId]);

  const send = async () => {
    if (!targetFamily || !recipe) return;
    setSending(true);
    try {
      const res = await base44.functions.invoke("suggestRecipeToFamily", {
        recipe_id: recipe.id,
        to_family_id: targetFamily,
      });
      const name = families.find((f) => f.id === targetFamily)?.name;
      if (res.data?.duplicate) {
        toast({ title: "Already suggested", description: `That recipe is already waiting for ${name}.` });
      } else {
        toast({ title: `Shared with ${name}` });
      }
      onOpenChange(false);
    } catch (e) {
      toast({
        title: "Could not share that recipe",
        description: e?.response?.data?.error || e?.message,
        variant: "destructive",
      });
    } finally {
      setSending(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>Share this recipe</DialogTitle>
          <DialogDescription>
            Send {recipe?.title ? `"${recipe.title}"` : "this recipe"} to another family you share with.
          </DialogDescription>
        </DialogHeader>

        {loading ? (
          <div className="h-10 rounded-md bg-muted animate-pulse" />
        ) : families.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            You aren't connected with another family yet. Connect one on the Family page first.
          </p>
        ) : (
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
        )}

        <Button className="w-full" onClick={send} disabled={sending || !targetFamily}>
          {sending ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Send className="w-4 h-4 mr-2" />}
          {sending ? "Sending…" : "Send recipe"}
        </Button>
      </DialogContent>
    </Dialog>
  );
}