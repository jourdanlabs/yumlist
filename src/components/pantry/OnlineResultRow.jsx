import React from "react";
import { Button } from "@/components/ui/button";
import { Check, Loader2, PackagePlus, ShoppingCart } from "lucide-react";
import { Image } from "@/components/ui/image";

const DONE_LABELS = {
  pantry: "Added to your pantry",
  list: "Added to your shop list",
  both: "Added to your pantry and shop list",
};

export default function OnlineResultRow({ product, done, busy, onAdd }) {
  return (
    <div className="py-3 space-y-2">
      <div className="flex items-start gap-3">
        {product.image_url ? (
          <Image src={product.image_url} alt="" className="w-10 h-10 rounded-md flex-shrink-0" />
        ) : (
          <div className="w-10 h-10 rounded-md bg-muted flex-shrink-0" />
        )}
        <div className="min-w-0">
          <div className="text-sm font-medium truncate">{product.name}</div>
          <div className="text-xs text-muted-foreground truncate">
            {[product.brand, product.category].filter(Boolean).join(" · ") || "No brand listed"}
          </div>
        </div>
      </div>
      {done ? (
        <div className="flex items-center gap-1.5 text-xs text-emerald-700 pl-[52px]">
          <Check className="w-3.5 h-3.5 flex-shrink-0" />
          {DONE_LABELS[done]}
        </div>
      ) : (
        <div className="flex flex-wrap gap-1.5 pl-[52px]">
          <Button size="sm" variant="outline" disabled={busy} onClick={() => onAdd("pantry")} className="text-xs">
            <PackagePlus className="w-3.5 h-3.5 mr-1" /> Pantry
          </Button>
          <Button size="sm" variant="outline" disabled={busy} onClick={() => onAdd("list")} className="text-xs">
            <ShoppingCart className="w-3.5 h-3.5 mr-1" /> Shop list
          </Button>
          <Button size="sm" disabled={busy} onClick={() => onAdd("both")} className="text-xs">
            {busy ? <Loader2 className="w-3.5 h-3.5 mr-1 animate-spin" /> : null} Both
          </Button>
        </div>
      )}
    </div>
  );
}