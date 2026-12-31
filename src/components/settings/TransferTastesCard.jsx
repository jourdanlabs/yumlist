import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { ArrowRightLeft, Loader2 } from "lucide-react";
import { toast } from "@/components/ui/use-toast";

export default function TransferTastesCard() {
  const { user } = useCurrentUser();
  const [code, setCode] = useState("");
  const [removeFromCurrent, setRemoveFromCurrent] = useState(false);
  const [saving, setSaving] = useState(false);
  const [result, setResult] = useState(null);

  const transfer = async (e) => {
    e.preventDefault();
    if (!code.trim()) {
      toast({ title: "Enter the other family's invite code", variant: "destructive" });
      return;
    }
    setSaving(true);
    setResult(null);
    try {
      const res = await base44.functions.invoke("transferTastes", {
        invite_code: code.trim(),
        remove_from_current: removeFromCurrent,
      });
      const data = res.data || {};
      if (data.error) throw new Error(data.error);
      setResult(data);
      setCode("");
      toast({ title: "Tastes transferred", description: `${data.family_name} now has your likes and dislikes.` });
    } catch (err) {
      const message = err?.response?.data?.error || err.message;
      toast({ title: "Transfer failed", description: message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <ArrowRightLeft className="w-5 h-5" /> Transfer my tastes
        </CardTitle>
        <CardDescription>
          Send your likes, dislikes, allergies and sensitivities, star ratings and the recipes you added to another family.
          Enter that family's invite code from their Family page.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {!user?.family_id ? (
          <p className="text-sm text-muted-foreground">Join a family first, then you can transfer your tastes.</p>
        ) : (
          <form onSubmit={transfer} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="transferCode">Other family's invite code</Label>
              <Input
                id="transferCode"
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                placeholder="e.g. 7KQ2M9"
                className="font-mono tracking-widest"
                maxLength={20}
              />
            </div>
            <label className="flex items-start gap-3 text-sm">
              <Checkbox
                checked={removeFromCurrent}
                onCheckedChange={(v) => setRemoveFromCurrent(v === true)}
                className="mt-0.5"
              />
              <span>
                Move them instead of copying
                <span className="block text-xs text-muted-foreground">
                  Removes these likes, dislikes, allergies, ratings and recipes from your current family.
                </span>
              </span>
            </label>
            <Button type="submit" disabled={saving}>
              {saving ? (
                <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Transferring...</>
              ) : (
                <><ArrowRightLeft className="w-4 h-4 mr-2" /> Transfer tastes</>
              )}
            </Button>
          </form>
        )}

        {result && (
          <p className="text-sm text-muted-foreground">
            {result.removed ? "Moved" : "Copied"} {result.reactions} like{result.reactions === 1 ? "" : "s"} and dislikes,{" "}
            {result.flags} allergy or sensitivity flag{result.flags === 1 ? "" : "s"}, {result.ratings} rating
            {result.ratings === 1 ? "" : "s"}, and {result.recipes} recipe{result.recipes === 1 ? "" : "s"} to{" "}
            {result.family_name}.
          </p>
        )}
      </CardContent>
    </Card>
  );
}