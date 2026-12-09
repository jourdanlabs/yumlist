import React, { useState } from "react";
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
  const { user, refresh } = useCurrentUser();
  const [saving, setSaving] = useState(false);
  const current = Number(user?.meal_repeat_alert_days ?? 7);

  const save = async (value) => {
    if (value === current) return;
    setSaving(true);
    try {
      await base44.auth.updateMe({ meal_repeat_alert_days: value });
      await refresh();
      toast({
        title: value === 0 ? "Repeat meal alert turned off" : `Repeat meal alert set to ${value} days`,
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
          Get a heads up when you plan a meal that is already on the calendar from the last few days.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="grid grid-cols-4 gap-2">
          {OPTIONS.map((opt) => (
            <Button
              key={opt.value}
              variant={current === opt.value ? "default" : "outline"}
              disabled={saving}
              onClick={() => save(opt.value)}
            >
              {opt.label}
            </Button>
          ))}
        </div>
        <p className="text-xs text-muted-foreground flex items-center gap-1">
          {saving ? (
            <>
              <Loader2 className="w-3 h-3 animate-spin" /> Saving…
            </>
          ) : (
            "Shown when you add a meal to the calendar."
          )}
        </p>
      </CardContent>
    </Card>
  );
}