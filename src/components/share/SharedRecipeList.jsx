import React, { useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Copy, Check, ChevronDown } from "lucide-react";

const asList = (value) => {
  if (Array.isArray(value)) return value.filter(Boolean);
  if (typeof value === "string" && value.trim()) {
    return value.split("\n").map((s) => s.trim()).filter(Boolean);
  }
  return [];
};

export default function SharedRecipeList({ recipes, onCopy }) {
  const [openKey, setOpenKey] = useState(null);

  if (recipes.length === 0) {
    return (
      <p className="text-sm text-muted-foreground py-8 text-center">No recipes shared yet.</p>
    );
  }

  return (
    <div className="space-y-2">
      {recipes.map((r, index) => {
        const key = r.id || `recipe-${index}`;
        const isOpen = openKey === key;
        const ingredients = asList(r.ingredients);
        const saved = Boolean(r.already_saved);
        const toggle = () => setOpenKey(isOpen ? null : key);

        return (
          <Card
            key={key}
            className="cursor-pointer transition-colors hover:border-primary/40"
            onClick={toggle}
            role="button"
            tabIndex={0}
            aria-expanded={isOpen}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                toggle();
              }
            }}
          >
            <CardContent className="py-3 px-4 space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="font-medium text-sm truncate">{r.title}</div>
                  <div className="text-xs text-muted-foreground truncate">
                    {ingredients.length} ingredients{r.source ? ` · ${r.source}` : ""}
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={saved}
                    onClick={(e) => { e.stopPropagation(); onCopy(r); }}
                  >
                    {saved ? <Check className="w-4 h-4 mr-1" /> : <Copy className="w-4 h-4 mr-1" />}
                    {saved ? "In your recipes" : "Copy"}
                  </Button>
                  <Button size="sm" variant="ghost" onClick={(e) => { e.stopPropagation(); toggle(); }}>
                    {isOpen ? "Hide" : "View"}
                    <ChevronDown className={`w-4 h-4 ml-1 transition-transform ${isOpen ? "rotate-180" : ""}`} />
                  </Button>
                </div>
              </div>

              {isOpen && (
                <div className="space-y-3 border-t border-border pt-3">
                  <div>
                    <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-1">Ingredients</div>
                    {ingredients.length === 0 ? (
                      <p className="text-sm text-muted-foreground">No ingredients listed.</p>
                    ) : (
                      <ul className="list-disc pl-5 space-y-0.5 text-sm">
                        {ingredients.map((ing, i) => <li key={i}>{ing}</li>)}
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