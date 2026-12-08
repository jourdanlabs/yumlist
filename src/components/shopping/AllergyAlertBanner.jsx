import React from "react";
import { AlertTriangle } from "lucide-react";
import { capitalize } from "@/lib/utils";

// Lists every item on the shopping list that contains a tracked allergen.
export default function AllergyAlertBanner({ items = [], flagsFor }) {
  const hits = items
    .map((item) => ({ name: item.name, flags: flagsFor ? flagsFor(item.name) : [] }))
    .filter((hit) => hit.flags.length);
  if (!hits.length) return null;

  const hasAllergy = hits.some((hit) => hit.flags.some((f) => f.flag_type === "allergy"));

  return (
    <div
      role="alert"
      className={`rounded-xl border-2 p-3 flex items-start gap-3 ${
        hasAllergy
          ? "border-destructive bg-destructive/10"
          : "border-amber-500 bg-amber-500/10"
      }`}
    >
      <AlertTriangle
        className={`w-5 h-5 flex-shrink-0 mt-0.5 ${hasAllergy ? "text-destructive" : "text-amber-600"}`}
        aria-hidden="true"
      />
      <div className="min-w-0 space-y-1">
        <p className={`font-semibold text-sm ${hasAllergy ? "text-destructive" : "text-amber-800 dark:text-amber-300"}`}>
          {hasAllergy ? "Allergy alert" : "Sensitivity alert"}: {hits.length} item{hits.length === 1 ? "" : "s"} on this list
        </p>
        <p className="text-xs sm:text-sm text-foreground/80">
          These contain something your family tracks:
        </p>
        <ul className="flex flex-wrap gap-1.5 pt-0.5">
          {hits.map((hit) => (
            <li
              key={hit.name}
              className={`text-[11px] sm:text-xs px-2 py-0.5 rounded-full font-medium ${
                hit.flags.some((f) => f.flag_type === "allergy")
                  ? "bg-destructive/15 text-destructive"
                  : "bg-amber-500/20 text-amber-800 dark:text-amber-300"
              }`}
            >
              {capitalize(hit.name)}
              {hit.flags[0]?.member_name ? ` · ${hit.flags[0].member_name}` : ""}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}