import React from "react";
import { AlertTriangle } from "lucide-react";

// Shows who in the family has an allergy or sensitivity to this item.
export default function AllergyWarning({ flags = [], className = "" }) {
  if (!flags.length) return null;
  return (
    <div className={`flex flex-wrap items-center gap-1 ${className}`}>
      {flags.map((f, i) => (
        <span
          key={`${f.member_name || "member"}-${i}`}
          className={`inline-flex items-center gap-1 text-[11px] sm:text-xs px-2 py-0.5 rounded-full ${
            f.flag_type === "allergy"
              ? "bg-destructive/15 text-destructive"
              : "bg-amber-500/15 text-amber-700 dark:text-amber-400"
          }`}
        >
          <AlertTriangle className="w-3 h-3 flex-shrink-0" />
          {f.flag_type === "allergy" ? "Allergy" : "Sensitivity"}
          {f.member_name ? ` · ${f.member_name}` : ""}
        </span>
      ))}
    </div>
  );
}