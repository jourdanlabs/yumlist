import React from "react";
import { Card, CardContent } from "@/components/ui/card";

const allergyTone = "bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300";
const sensitivityTone = "bg-yellow-100 text-yellow-900 dark:bg-yellow-950 dark:text-yellow-300";

export default function SharedAllergyList({ items }) {
  if (items.length === 0) {
    return (
      <p className="text-sm text-muted-foreground py-8 text-center">
        No allergies or sensitivities shared yet.
      </p>
    );
  }

  return (
    <div className="space-y-2">
      {items.map((f) => (
        <Card key={f.id}>
          <CardContent className="py-3 px-4 space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-medium text-sm">{f.item_name}</span>
              <span className={`text-[11px] font-medium px-2 py-0.5 rounded-full ${f.flag_type === "allergy" ? allergyTone : sensitivityTone}`}>
                {f.flag_type === "allergy" ? "Allergy" : "Sensitivity"}
              </span>
              {f.severity && (
                <span className="text-xs text-muted-foreground capitalize">{f.severity}</span>
              )}
            </div>
            {(f.member_name || f.notes) && (
              <p className="text-xs text-muted-foreground">
                {[f.member_name, f.notes].filter(Boolean).join(" · ")}
              </p>
            )}
          </CardContent>
        </Card>
      ))}
    </div>
  );
}