import React, { useMemo, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ChefHat, ChevronDown, Plus, Check, Trash2, X } from "lucide-react";
import { cn } from "@/lib/utils";
import AllergyWarning from "@/components/shopping/AllergyWarning";
import QuantityStepper from "@/components/shopping/QuantityStepper";

// Recipe-requested items, grouped by recipe. A recipe's checkbox adds/removes all its
// items; each item can also be added or rejected on its own.
export default function RecipeRequestSummary({ items, checked = {}, onToggle, onSkip, onRemove, onSetState, onDeleteRecipe, onQuantity, flagsFor }) {
  const [openRecipe, setOpenRecipe] = useState(null);

  const requests = useMemo(() => {
    const map = {};
    items.forEach((item) => {
      const title = (item.recipe_title || "").trim();
      if (!title) return;
      const entry = (map[title] = map[title] || { recipe: title, requesters: new Set(), items: [] });
      entry.items.push(item);
      if (item.requested_by_name) entry.requesters.add(item.requested_by_name);
    });
    return Object.values(map)
      .map((e) => ({ ...e, requesters: [...e.requesters] }))
      .sort((a, b) => b.items.length - a.items.length);
  }, [items]);

  // Items still missing from the shopping list, across every recipe.
  const pendingIds = requests.flatMap((r) =>
    r.items.filter((i) => !i.on_shopping_list).map((i) => i.id)
  );

  if (requests.length === 0) return null;

  return (
    <Card className="print-break no-print">
      <CardContent className="p-0 divide-y divide-border">
        <div className="flex flex-wrap items-center gap-2 px-3 py-3 sm:px-4">
          <ChefHat className="w-4 h-4 text-muted-foreground" />
          <h2 className="text-sm font-medium">Recipe requests</h2>
          <span className="text-sm text-muted-foreground">{requests.length}</span>
          <Button
            size="sm"
            variant="outline"
            className="w-full sm:ml-auto sm:w-auto"
            disabled={pendingIds.length === 0}
            onClick={() => onSetState?.(pendingIds, true)}
          >
            <Plus className="w-4 h-4 mr-2" />
            Add all ({pendingIds.length})
          </Button>
        </div>
        {requests.map((r) => {
          const open = openRecipe === r.recipe;
          const ids = r.items.map((i) => i.id);
          const added = r.items.filter((i) => i.on_shopping_list).length;
          const allAdded = added === r.items.length;
          return (
            <div key={r.recipe}>
              <div className="flex items-center gap-2 px-3 py-2 hover:bg-accent/40 transition-colors sm:gap-3 sm:px-4">
                <input
                  type="checkbox"
                  checked={allAdded}
                  ref={(el) => { if (el) el.indeterminate = added > 0 && !allAdded; }}
                  onChange={() => onSetState?.(ids, !allAdded)}
                  className="w-4 h-4 flex-shrink-0 rounded border-input accent-primary"
                  aria-label={`Add all items from ${r.recipe} to the shopping list`}
                />
                <button
                  type="button"
                  onClick={() => setOpenRecipe(open ? null : r.recipe)}
                  className="flex-1 min-w-0 flex items-center gap-2 min-h-[44px] text-left"
                >
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-medium italic truncate">{r.recipe}</div>
                    <div className="text-xs sm:text-sm text-muted-foreground truncate">
                      Requested by {r.requesters.length ? r.requesters.join(", ") : "a family member"} · {added} of {r.items.length} on list
                    </div>
                  </div>
                  <ChevronDown className={cn("w-4 h-4 flex-shrink-0 text-muted-foreground transition-transform", open && "rotate-180")} />
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteRecipe?.(r.recipe)}
                  className="text-muted-foreground hover:text-destructive transition-colors p-1 min-h-[44px] min-w-[44px] flex items-center justify-center flex-shrink-0"
                  aria-label={`Delete ${r.recipe} from the shopping list`}
                  title="Delete this recipe from the list"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
              {open && (
                <div className="divide-y divide-border border-t border-border bg-muted/30">
                  {r.items.map((item) => {
                    const status = checked[item.id];
                    const bought = status === "bought";
                    const skipped = status === "skipped";
                    const flags = flagsFor ? flagsFor(item.name) : [];
                    const hasAllergy = flags.some((f) => f.flag_type === "allergy");
                    if (!item.on_shopping_list) {
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => onSetState?.([item.id], true)}
                          className="w-full flex items-center gap-3 pl-8 pr-4 py-2.5 min-h-[44px] text-left hover:bg-accent/40 transition-colors"
                        >
                          <Plus className="w-4 h-4 flex-shrink-0 text-primary" />
                          <span className="flex-1 min-w-0">
                            <span className="block text-sm truncate">{item.name}</span>
                            <AllergyWarning flags={flags} className="mt-1" />
                          </span>
                          <span className="text-xs text-muted-foreground">Add</span>
                        </button>
                      );
                    }
                    return (
                      <div
                        key={item.id}
                        className={cn(
                          "pl-5 pr-3 py-2.5 transition-colors border-l-4 sm:pl-8 sm:pr-4",
                          hasAllergy
                            ? "bg-destructive/5 border-destructive"
                            : flags.length
                            ? "bg-amber-500/5 border-amber-500"
                            : "border-transparent hover:bg-accent/40"
                        )}
                      >
                        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-2">
                          <button
                            type="button"
                            onClick={() => onToggle?.(item.id)}
                            className="flex-1 min-w-0 text-left min-h-[44px] sm:min-h-0 flex flex-col justify-center"
                          >
                            <div className={cn("text-sm truncate", bought && "line-through text-muted-foreground", skipped && "text-muted-foreground italic")}>
                              {item.name}
                            </div>
                            {item.brand && <span className="text-xs text-muted-foreground truncate block">{item.brand}</span>}
                            {skipped && (
                              <span className="inline-block mt-0.5 text-[11px] uppercase tracking-wide text-amber-600">Skipped</span>
                            )}
                            <AllergyWarning flags={flags} className="mt-1" />
                          </button>
                          <div className="flex items-center gap-2 sm:flex-shrink-0">
                            <QuantityStepper
                              value={item.quantity}
                              onChange={(next) => onQuantity?.(item.id, next)}
                              className="flex-shrink-0"
                            />
                            <Button
                              type="button"
                              variant={bought ? "default" : "outline"}
                              size="sm"
                              onClick={() => onToggle?.(item.id)}
                              className={cn("flex-1 sm:flex-none text-xs px-2", bought && "bg-emerald-600 hover:bg-emerald-700 text-white")}
                              aria-label={bought ? "Undo bought" : "Mark as bought"}
                            >
                              <Check className="w-3.5 h-3.5" />
                              Bought
                            </Button>
                            <button
                              type="button"
                              onClick={() => onRemove?.(item.id)}
                              className="text-muted-foreground hover:text-destructive transition-colors p-1 min-h-[44px] min-w-[44px] flex items-center justify-center flex-shrink-0"
                              aria-label="Reject item from shopping list"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}