import React, { useState, useEffect, useCallback } from "react";
import { base44 } from "@/api/base44Client";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { ArrowRightLeft, Check, Loader2, UserRoundCheck, X } from "lucide-react";
import { toast } from "@/components/ui/use-toast";

export default function ProfileTransferCard() {
  const { user } = useCurrentUser();
  const [code, setCode] = useState("");
  const [mine, setMine] = useState([]);
  const [awaiting, setAwaiting] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState("");

  const load = useCallback(async () => {
    try {
      const res = await base44.functions.invoke("profileTransfer", { action: "list" });
      setMine(res.data?.mine || []);
      setAwaiting(res.data?.awaiting_me || []);
    } catch {
      // A missing list is not worth an error toast.
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const requestMove = async (e) => {
    e.preventDefault();
    if (!code.trim()) {
      toast({ title: "Enter the other family's invite code", variant: "destructive" });
      return;
    }
    setSaving(true);
    try {
      const res = await base44.functions.invoke("profileTransfer", {
        action: "request",
        invite_code: code.trim(),
      });
      if (res.data?.error) throw new Error(res.data.error);
      setCode("");
      toast({
        title: "Request sent",
        description: `The owner of ${res.data?.family_name || "that family"} will approve or decline your move.`,
      });
      await load();
    } catch (err) {
      const message = err?.response?.data?.error || err.message;
      toast({ title: "Request failed", description: message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const cancel = async (id) => {
    setBusyId(id);
    try {
      const res = await base44.functions.invoke("profileTransfer", { action: "cancel", request_id: id });
      if (res.data?.error) throw new Error(res.data.error);
      toast({ title: "Request withdrawn" });
      await load();
    } catch (err) {
      toast({ title: "Could not withdraw", description: err?.response?.data?.error || err.message, variant: "destructive" });
    } finally {
      setBusyId("");
    }
  };

  const decide = async (id, decision) => {
    setBusyId(id);
    try {
      const res = await base44.functions.invoke("profileTransfer", {
        action: "decide",
        request_id: id,
        decision,
      });
      if (res.data?.error) throw new Error(res.data.error);
      if (decision === "approve") {
        toast({
          title: "Move approved",
          description: `${res.data?.reactions || 0} likes and dislikes and ${res.data?.recipes || 0} recipes came along.`,
        });
      } else {
        toast({ title: "Move declined" });
      }
      await load();
    } catch (err) {
      toast({ title: "Could not answer", description: err?.response?.data?.error || err.message, variant: "destructive" });
    } finally {
      setBusyId("");
    }
  };

  const pendingMine = mine.filter((r) => r.status === "pending");
  const declinedMine = mine.filter((r) => r.status === "declined");

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <UserRoundCheck className="w-5 h-5" /> Move my whole profile
        </CardTitle>
        <CardDescription>
          Ask another family to take you in. Their family owner approves the move, then you leave your current family
          and your likes, dislikes, allergies and sensitivities, star ratings and the recipes you added come with you.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {!user?.family_id ? (
          <p className="text-sm text-muted-foreground">Join a family first, then you can ask to move.</p>
        ) : (
          <>
            {pendingMine.map((r) => (
              <div key={r.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3 text-sm">
                <span>
                  Waiting for the owner of <span className="font-medium">{r.to_family_name}</span> to approve your move.
                </span>
                <Button variant="outline" size="sm" onClick={() => cancel(r.id)} disabled={busyId === r.id}>
                  {busyId === r.id ? <Loader2 className="w-4 h-4 animate-spin" /> : <X className="w-4 h-4 mr-1" />}
                  Withdraw
                </Button>
              </div>
            ))}

            {declinedMine.map((r) => (
              <p key={r.id} className="text-sm text-muted-foreground">
                {r.decided_by_name || "The family owner"} declined your move to {r.to_family_name}.
              </p>
            ))}

            {!pendingMine.length && (
              <form onSubmit={requestMove} className="space-y-3">
                <div className="space-y-2">
                  <Label htmlFor="moveCode">Other family's invite code</Label>
                  <Input
                    id="moveCode"
                    value={code}
                    onChange={(e) => setCode(e.target.value.toUpperCase())}
                    placeholder="e.g. 7KQ2M9"
                    className="font-mono tracking-widest"
                    maxLength={20}
                  />
                </div>
                <Button type="submit" disabled={saving}>
                  {saving ? (
                    <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Sending...</>
                  ) : (
                    <><ArrowRightLeft className="w-4 h-4 mr-2" /> Request to move</>
                  )}
                </Button>
              </form>
            )}
          </>
        )}

        {!loading && awaiting.length > 0 && (
          <div className="space-y-3 border-t pt-4">
            <p className="text-sm font-medium">Moves waiting for your approval</p>
            {awaiting.map((r) => (
              <div key={r.id} className="space-y-2 rounded-lg border p-3 text-sm">
                <p>
                  <span className="font-medium">{r.requester_name}</span> wants to leave {r.from_family_name} and join your
                  family.
                </p>
                <div className="flex flex-wrap gap-2">
                  <Button size="sm" onClick={() => decide(r.id, "approve")} disabled={busyId === r.id}>
                    {busyId === r.id ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4 mr-1" />}
                    Approve move
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => decide(r.id, "decline")} disabled={busyId === r.id}>
                    Decline
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}