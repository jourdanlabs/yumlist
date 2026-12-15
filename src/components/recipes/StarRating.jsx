import React from "react";
import { Star } from "lucide-react";
import { cn } from "@/lib/utils";

const STARS = [1, 2, 3, 4, 5];

export default function StarRating({ value = 0, onChange, readOnly = false, size = "sm", className }) {
  const iconSize = size === "lg" ? "w-5 h-5" : "w-4 h-4";

  if (readOnly) {
    return (
      <span
        className={cn("inline-flex items-center gap-0.5", className)}
        aria-label={`${Number(value).toFixed(1)} out of 5 stars`}
      >
        {STARS.map((s) => (
          <Star
            key={s}
            className={cn(
              iconSize,
              s <= Math.round(Number(value) || 0)
                ? "fill-amber-400 text-amber-400"
                : "text-muted-foreground/40"
            )}
          />
        ))}
      </span>
    );
  }

  return (
    <span className={cn("inline-flex items-center", className)}>
      {STARS.map((s) => (
        <button
          key={s}
          type="button"
          onClick={() => onChange?.(s)}
          aria-label={`Rate ${s} star${s > 1 ? "s" : ""}`}
          className="flex items-center justify-center min-w-[36px] min-h-[44px] md:min-w-[28px] md:min-h-[32px]"
        >
          <Star
            className={cn(
              iconSize,
              s <= Number(value || 0)
                ? "fill-amber-400 text-amber-400"
                : "text-muted-foreground/40 hover:text-amber-400"
            )}
          />
        </button>
      ))}
    </span>
  );
}