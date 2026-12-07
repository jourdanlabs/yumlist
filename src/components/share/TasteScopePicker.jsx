import React from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { User, Users, UserRound } from "lucide-react";
import { cn } from "@/lib/utils";

const OPTIONS = [
  { type: "me", label: "Just me", icon: User },
  { type: "family", label: "Whole family", icon: Users },
  { type: "member", label: "One member", icon: UserRound },
];

// Chooses whose likes, dislikes and allergies go into what gets shared.
export default function TasteScopePicker({ scope, onChange, members = [], familyName }) {
  const pick = (type) => {
    const memberKey =
      type === "member" ? (scope.type === "member" ? scope.memberKey : members[0]?.key || "") : "";
    onChange({ type, memberKey });
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Whose tastes to share</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="grid grid-cols-3 gap-2">
          {OPTIONS.map(({ type, label, icon: Icon }) => (
            <button
              key={type}
              type="button"
              onClick={() => pick(type)}
              aria-pressed={scope.type === type}
              className={cn(
                "flex flex-col items-center justify-center gap-1 rounded-lg border p-3 text-xs font-medium transition-colors min-h-[44px]",
                scope.type === type
                  ? "border-primary bg-primary/10 text-primary"
                  : "border-border text-muted-foreground hover:bg-accent"
              )}
            >
              <Icon className="w-4 h-4" />
              {label}
            </button>
          ))}
        </div>

        {scope.type === "family" && (
          <p className="text-xs text-muted-foreground">
            Includes everyone's likes, dislikes and allergies from {familyName || "your family"}.
          </p>
        )}

        {scope.type === "member" &&
          (members.length === 0 ? (
            <p className="text-xs text-muted-foreground">No other family members to pick from yet.</p>
          ) : (
            <div className="space-y-2">
              <Label className="text-xs">Family member</Label>
              <Select
                value={scope.memberKey}
                onValueChange={(value) => onChange({ type: "member", memberKey: value })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Pick a member" />
                </SelectTrigger>
                <SelectContent>
                  {members.map((m) => (
                    <SelectItem key={m.key} value={m.key}>
                      {m.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          ))}

        <p className="text-xs text-muted-foreground">Only the selection above goes into what you send.</p>
      </CardContent>
    </Card>
  );
}