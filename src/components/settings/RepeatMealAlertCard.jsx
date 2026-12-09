import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { CalendarClock, Loader2 } from "lucide-react";
import { toast } from "@/components/ui/use-toast";

const OPTIONS = [
  { value: 0, label: "Off" },
  { value: 3, label: "3 days" },
  { value: 7, label: "7 days" },
  { value: 14, label: "14 days" },
];

export default function RepeatMealAlertCard() {
  const { user } = useCurrentUser();
  const [family, setFamily] = useState(null);
  const [loadingFamily, setLoadingFamily] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const familyId = user?.family_id;
    if (!familyId) {
      setLoadingFamily(false);
      return;
    }
    let active = true;
    base44.entities.Family.get(familyId)
      .then((f) => { if (active) setFamily(f); })
      .catch(() => {})
      .finally(() => { if (active) setLoadingFamily(false); });
    return () => { active = false; };
  }, [user?.family_id]);

  const current = Number(family?.meal_repeat_alert_days ?? 7);

  const save = async (value) => {
    if (!family || value === current) return;
    setSaving(true);
    try {
      await base44.entities.Family.update(family.id, { meal_repeat_alert_days: value });
      setFamily((prev) => ({ ...prev, meal_repeat_alert_days: value }));
      toast({
        title: value === 0 ? "Repeat meal alert turned off for your family" : `Repeat meal alert set to ${value} days`,
      });
    } catch (err) {
      toast({ title: "Could not save that setting", description: err.message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <CalendarClock className="w-5 h-5" /> Repeat meal alert
        </CardTitle>
        <CardDescription>
          Get a heads up when anyone in your family plans a meal that is already on the calendar from the last few days.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {!loadingFamily && !family ? (
          <p className="text-sm text-muted-foreground">
            Create or join a family to set this.{" "}
            <Link to="/family" className="underline font-medium">Go to Family</Link>
          </p>
        ) : (
          <div className="grid grid-cols-4 gap-2">
            {OPTIONS.map((opt) => (
              <Button
                key={opt.value}
                variant={current === opt.value ? "default" : "outline"}
                disabled={saving || loadingFamily}
                onClick={() => save(opt.value)}
              >
                {opt.label}
              </Button>
            ))}
          </div>
        )}
        <p className="text-xs text-muted-foreground flex items-center gap-1">
          {saving ? (
            <>
              <Loader2 className="w-3 h-3 animate-spin" /> Saving…
            </>
          ) : (
            "Applies to everyone in your family."
          )}
        </p>
      </CardContent>
    </Card>
  );
}