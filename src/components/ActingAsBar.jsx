import React from "react";
import { cn } from "@/lib/utils";

export default function ActingAsBar({ minors = [], actingId, onChange }) {
  if (minors.length === 0) return null;
  const options = [{ id: null, name: "Me" }, ...minors.map((m) => ({ id: m.id, name: m.name }))];

  return (
    <div className="flex flex-wrap items-center gap-2 rounded-lg border border-border bg-card p-2">
      <span className="text-xs sm:text-sm text-muted-foreground pl-1">Reacting as</span>
      <div className="flex flex-wrap gap-1.5 ml-auto">
        {options.map((o) => {
          const active = (actingId || null) === o.id;
          return (
            <button
              key={o.id || "me"}
              type="button"
              onClick={() => onChange(o.id)}
              aria-pressed={active}
              className={cn(
                "rounded-full border px-3 py-1.5 text-xs sm:text-sm font-medium transition-colors min-h-[36px] max-w-[10rem] truncate",
                active
                  ? "bg-primary text-primary-foreground border-primary"
                  : "bg-card text-muted-foreground border-border hover:text-foreground"
              )}
            >
              {o.name}
            </button>
          );
        })}
      </div>
    </div>
  );
}