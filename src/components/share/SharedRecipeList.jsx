import React, { useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Copy, Check, ChevronDown } from "lucide-react";

export default function SharedRecipeList({ recipes, copiedId, onCopy }) {
  const [openId, setOpenId] = useState(null);

  if (recipes.length === 0) {
    return (
      <p className="text-sm text-muted-foreground py-8 text-center">No recipes shared yet.</p>
    );
  }

  return (
    <div className="space-y-2">
      {recipes.map((r) => {
        const isOpen = openId === r.id;
        return (
          <Card key={r.id}>
            <CardContent className="py-3 px-4 space-y-3">
              <div className="flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => setOpenId(isOpen ? null : r.id)}
                  className="min-w-0 flex-1 text-left"
                >
                  <div className="font-medium text-sm truncate">{r.title}</div>
                  <div className="text-xs text-muted-foreground truncate">
                    {(r.ingredients || []).length} ingredients{r.source ? ` · ${r.source}` : ""}
                  </div>
                </button>
                <div className="flex items-center gap-1 shrink-0">
                  <Button size="sm" variant="secondary" onClick={() => onCopy(r)}>
                    {copiedId === r.id ? <Check className="w-4 h-4 mr-1" /> : <Copy className="w-4 h-4 mr-1" />}
                    {copiedId === r.id ? "Copied" : "Copy"}
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => setOpenId(isOpen ? null : r.id)}
                    aria-label={isOpen ? "Hide recipe" : "Show recipe"}
                  >
                    <ChevronDown className={`w-4 h-4 transition-transform ${isOpen ? "rotate-180" : ""}`} />
                  </Button>
                </div>
              </div>

              {isOpen && (
                <div className="space-y-3 border-t border-border pt-3">
                  <div>
                    <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-1">Ingredients</div>
                    {(r.ingredients || []).length === 0 ? (
                      <p className="text-sm text-muted-foreground">No ingredients listed.</p>
                    ) : (
                      <ul className="list-disc pl-5 space-y-0.5 text-sm">
                        {r.ingredients.map((ing, i) => <li key={i}>{ing}</li>)}
                      </ul>
                    )}
                  </div>
                  <div>
                    <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-1">Instructions</div>
                    <p className="text-sm whitespace-pre-line">
                      {r.instructions || "No instructions listed."}
                    </p>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}