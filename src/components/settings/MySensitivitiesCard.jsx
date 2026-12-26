import React, { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ShieldAlert, Loader2, Trash2 } from "lucide-react";
import { toast } from "@/components/ui/use-toast";
import { useCurrentUser } from "@/hooks/useCurrentUser";

const SEVERITY_LABEL = { mild: "Mild", moderate: "Moderate", severe: "Severe" };

export default function MySensitivitiesCard() {
  const { user } = useCurrentUser();
  const selfName = (user?.display_name || user?.full_name || user?.email || "").trim();
  const [flags, setFlags] = useState([]);
  const [loading, setLoading] = useState(true);
  const [removingId, setRemovingId] = useState("");

  useEffect(() => {
    if (!user?.family_id) {
      setLoading(false);
      return;
    }
    base44.entities.AllergyFlag.filter({ family_id: user.family_id }, "-created_date")
      .then((res) => setFlags(Array.isArray(res) ? res : res.items || []))
      .catch(() => setFlags([]))
      .finally(() => setLoading(false));
  }, [user?.family_id]);

  // Flags attributed to this member, plus any flagged for the whole family.
  const mine = flags.filter((f) => {
    const name = (f.member_name || "").trim().toLowerCase();
    return !name || name === selfName.toLowerCase();
  });

  const remove = async (flag) => {
    setRemovingId(flag.id);
    try {
      await base44.entities.AllergyFlag.delete(flag.id);
      setFlags((prev) => prev.filter((f) => f.id !== flag.id));
      toast({ title: "Flag removed", description: `"${flag.item_name}" is no longer flagged for you.` });
    } catch (e) {
      toast({ title: "Could not remove flag", variant: "destructive" });
    } finally {
      setRemovingId("");
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <ShieldAlert className="w-5 h-5" /> Allergies &amp; sensitivities
        </CardTitle>
        <CardDescription>Flags that apply to you. Remove any that no longer apply.</CardDescription>
      </CardHeader>
      <CardContent>
        {loading ? (
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="w-4 h-4 animate-spin" /> Loading…
          </div>
        ) : mine.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Nothing flagged for you. Flag an item from your pantry to add one.
          </p>
        ) : (
          <ul className="space-y-2">
            {mine.map((flag) => (
              <li
                key={flag.id}
                className="flex items-start justify-between gap-3 rounded-lg border border-border p-3"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium text-sm">{flag.item_name}</span>
                    <span
                      className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs ${
                        flag.flag_type === "allergy"
                          ? "bg-destructive/15 text-destructive"
                          : "bg-amber-500/15 text-amber-700 dark:text-amber-400"
                      }`}
                    >
                      {flag.flag_type === "allergy" ? "Allergy" : "Sensitivity"}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {SEVERITY_LABEL[flag.severity] || "Moderate"}
                      {!flag.member_name && " · Whole family"}
                    </span>
                  </div>
                  {flag.notes && <p className="text-xs text-muted-foreground break-words">{flag.notes}</p>}
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => remove(flag)}
                  disabled={removingId === flag.id}
                  aria-label={`Remove ${flag.item_name} flag`}
                  className="text-muted-foreground hover:text-destructive shrink-0"
                >
                  {removingId === flag.id ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Trash2 className="w-4 h-4" />
                  )}
                </Button>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}