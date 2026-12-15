import React, { useState } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

export default function CategoryGroup({ title, count, defaultOpen = false, children }) {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <div>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="flex w-full items-center gap-2 rounded-lg px-1 py-2 min-h-[44px] text-left hover:bg-muted/60 transition-colors"
      >
        <ChevronDown
          className={cn("w-4 h-4 shrink-0 text-muted-foreground transition-transform", open ? "" : "-rotate-90")}
        />
        <span className="font-heading text-base sm:text-lg font-semibold">{title}</span>
        <span className="text-xs sm:text-sm font-normal text-muted-foreground">({count})</span>
      </button>
      {open && <div className="mt-2 sm:mt-3">{children}</div>}
    </div>
  );
}