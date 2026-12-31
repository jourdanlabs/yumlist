import React from "react";
import { Minus, Plus } from "lucide-react";
import { cn } from "@/lib/utils";

// Small quantity control for a shopping list row. Clamped to 1-99.
export default function QuantityStepper({ value, onChange, className }) {
  const qty = Math.max(1, Number(value) || 1);
  const set = (next) => onChange?.(Math.min(99, Math.max(1, next)));

  return (
    <div
      className={cn(
        "no-print inline-flex items-center rounded-md border border-input bg-card overflow-hidden",
        className
      )}
    >
      <button
        type="button"
        onClick={() => set(qty - 1)}
        disabled={qty <= 1}
        aria-label="Decrease quantity"
        className="px-2.5 py-2 text-muted-foreground hover:text-foreground disabled:opacity-40 transition-colors sm:px-1.5 sm:py-1.5"
      >
        <Minus className="w-3.5 h-3.5" />
      </button>
      <span className="min-w-[1.75rem] text-center text-sm font-medium tabular-nums">{qty}</span>
      <button
        type="button"
        onClick={() => set(qty + 1)}
        disabled={qty >= 99}
        aria-label="Increase quantity"
        className="px-2.5 py-2 text-muted-foreground hover:text-foreground disabled:opacity-40 transition-colors sm:px-1.5 sm:py-1.5"
      >
        <Plus className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}