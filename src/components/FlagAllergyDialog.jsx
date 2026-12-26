import React, { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import MobileSelect from "@/components/MobileSelect";
import { Trash2, Loader2 } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useToast } from "@/components/ui/use-toast";
import { useCurrentUser } from "@/hooks/useCurrentUser";

const flagTypes = [
  { value: "allergy", label: "Allergy" },
  { value: "sensitivity", label: "Sensitivity" },
];

const severities = ["mild", "moderate", "severe"];

export default function FlagAllergyDialog({ open, onOpenChange, itemName, familyId, onFlagged, onFlagRemoved, existingFlags = [], defaultMemberName = "" }) {
  const { toast } = useToast();
  const { user } = useCurrentUser();
  const selfName = user?.display_name || user?.full_name || user?.email || "";
  const [flagType, setFlagType] = useState("allergy");
  const [severity, setSeverity] = useState("moderate");
  const [memberName, setMemberName] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [memberNames, setMemberNames] = useState([]);
  const [customMember, setCustomMember] = useState(false);
  const [removingId, setRemovingId] = useState("");

  const removeFlag = async (flag) => {
    setRemovingId(flag.id);
    try {
      await base44.entities.AllergyFlag.delete(flag.id);
      toast({
        title: "Flag removed",
        description: `"${itemName}" is no longer flagged. The item stays in your pantry.`,
      });
      onFlagRemoved?.();
    } catch (e) {
      toast({ title: "Could not remove flag", variant: "destructive" });
    } finally {
      setRemovingId("");
    }
  };

  useEffect(() => {
    if (open && familyId) {
      Promise.all([
        base44.entities.User.filter({ family_id: familyId }),
        base44.entities.MinorProfile.filter({ family_id: familyId }, { limit: 50 }),
      ])
        .then(([res, minorsPage]) => {
          const accounts = Array.isArray(res) ? res : res.items || [];
          const me = selfName.toLowerCase();
          const names = [
            ...accounts
              .map((m) => m.display_name || m.full_name || m.email)
              .filter((n) => (n || "").toLowerCase() !== me),
            ...(minorsPage.items || []).map((m) => m.name),
          ].filter(Boolean);
          setMemberNames([...new Set(names)]);
        })
        .catch(() => setMemberNames([]));
      setFlagType("allergy");
      setSeverity("moderate");
      setNotes("");
      setCustomMember(false);
    }
  }, [open, familyId, selfName]);

  // Default the affected member to whoever is flagging, or the minor they're acting for.
  useEffect(() => {
    if (open) setMemberName(defaultMemberName || selfName || "");
  }, [open, defaultMemberName, selfName]);

  const handleSave = async () => {
    setSaving(true);
    try {
      await base44.functions.invoke("flagAllergy", {
        item_name: itemName,
        flag_type: flagType,
        severity,
        member_name: memberName,
        notes,
      });
      toast({
        title: `${flagType === "allergy" ? "Allergy" : "Sensitivity"} flagged`,
        description: `"${itemName}" flagged for ${memberName || "your family"}.`,
      });
      onFlagged?.();
      onOpenChange(false);
    } catch (e) {
      toast({ title: "Could not save flag", variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Flag an allergy or sensitivity</DialogTitle>
          <DialogDescription>
            Mark &ldquo;{itemName}&rdquo; so your family knows to watch out for it.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-2">
          {existingFlags.length > 0 && (
            <div className="space-y-2">
              <Label>Current flags on this item</Label>
              <ul className="space-y-2">
                {existingFlags.map((f) => (
                  <li
                    key={f.id}
                    className="flex items-center justify-between gap-2 rounded-lg border border-border px-3 py-2 text-sm"
                  >
                    <span className="min-w-0">
                      <span className="font-medium">
                        {f.flag_type === "allergy" ? "Allergy" : "Sensitivity"}
                      </span>
                      <span className="text-muted-foreground"> · {f.member_name || "Whole family"}</span>
                    </span>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => removeFlag(f)}
                      disabled={removingId === f.id}
                      aria-label={`Remove flag for ${f.member_name || "whole family"}`}
                      className="text-muted-foreground hover:text-destructive shrink-0"
                    >
                      {removingId === f.id ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Trash2 className="w-4 h-4" />
                      )}
                    </Button>
                  </li>
                ))}
              </ul>
              <p className="text-xs text-muted-foreground">
                Removing a flag keeps the item in your pantry.
              </p>
            </div>
          )}
          <div className="space-y-2">
            <Label>Type</Label>
            <div className="flex gap-2">
              {flagTypes.map((ft) => (
                <button
                  key={ft.value}
                  type="button"
                  onClick={() => setFlagType(ft.value)}
                  className={`flex-1 rounded-lg border px-4 py-2 text-sm font-medium transition ${
                    flagType === ft.value
                      ? "border-primary bg-primary/10 text-primary"
                      : "border-border bg-card text-muted-foreground hover:bg-accent"
                  }`}
                >
                  {ft.label}
                </button>
              ))}
            </div>
          </div>
          <div className="space-y-2">
            <Label>Severity</Label>
            <div className="flex gap-2">
              {severities.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setSeverity(s)}
                  className={`flex-1 rounded-lg border px-3 py-2 text-sm capitalize transition ${
                    severity === s
                      ? "border-primary bg-primary/10 text-primary"
                      : "border-border bg-card text-muted-foreground hover:bg-accent"
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
          <div className="space-y-2">
            <Label>Who is affected?</Label>
            <MobileSelect
              value={
                customMember
                  ? "__custom"
                  : !memberName
                  ? "__family"
                  : memberName === selfName
                  ? "__me"
                  : memberName
              }
              onChange={(val) => {
                if (val === "__family") { setMemberName(""); setCustomMember(false); }
                else if (val === "__me") { setMemberName(selfName); setCustomMember(false); }
                else if (val === "__custom") { setMemberName(""); setCustomMember(true); }
                else { setMemberName(val); setCustomMember(false); }
              }}
              placeholder="Select who is affected"
              label="Who is affected?"
              options={[
                { value: "__me", label: selfName ? `Me (${selfName})` : "Me" },
                ...memberNames.map((name) => ({ value: name, label: name })),
                { value: "__custom", label: "Someone not listed…" },
                { value: "__family", label: "Whole family" },
              ]}
            />
            {customMember && (
              <Input
                value={memberName}
                onChange={(e) => setMemberName(e.target.value)}
                placeholder="Type a name"
              />
            )}
          </div>
          <div className="space-y-2">
            <Label htmlFor="notes">Notes (optional)</Label>
            <Textarea
              id="notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. reactions, alternatives…"
              rows={3}
            />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>
            Cancel
          </Button>
          <Button onClick={handleSave} disabled={saving}>
            {saving ? "Saving…" : "Save flag"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}