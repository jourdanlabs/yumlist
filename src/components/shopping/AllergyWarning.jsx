import React from "react";
import { AlertTriangle } from "lucide-react";

// Shows who in the family has an allergy or sensitivity to this item.
export default function AllergyWarning({ flags = [], className = "" }) {
  if (!flags.length) return null;
  return (
    <div className={`space-y-1 ${className}`}>
      {flags.map((f, i) => {
        const allergy = f.flag_type === "allergy";
        return (
          <div
            key={`${f.member_name || "member"}-${i}`}
            className={`flex items-start gap-1.5 rounded-md border px-2 py-1 text-[11px] sm:text-xs font-medium ${
              allergy
                ? "bg-destructive/10 border-destructive/40 text-destructive"
                : "bg-amber-500/10 border-amber-500/40 text-amber-800 dark:text-amber-300"
            }`}
          >
            <AlertTriangle className="w-3.5 h-3.5 mt-px flex-shrink-0" aria-hidden="true" />
            <span>
              {allergy ? "Allergy alert" : "Sensitivity"}: contains{" "}
              <span className="font-semibold">{f.item_name || "a tracked ingredient"}</span>
              {f.member_name ? ` · ${f.member_name}` : ""}
            </span>
          </div>
        );
      })}
    </div>
  );
}