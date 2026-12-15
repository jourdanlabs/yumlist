import React from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Copy, Check } from "lucide-react";

export default function SharedRecipeList({ recipes, copiedId, onCopy }) {
  if (recipes.length === 0) {
    return (
      <p className="text-sm text-muted-foreground py-8 text-center">No recipes shared yet.</p>
    );
  }

  return (
    <div className="space-y-2">
      {recipes.map((r) => (
        <Card key={r.id}>
          <CardContent className="py-3 px-4 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="font-medium text-sm truncate">{r.title}</div>
              <div className="text-xs text-muted-foreground truncate">
                {(r.ingredients || []).length} ingredients{r.source ? ` · ${r.source}` : ""}
              </div>
            </div>
            <Button size="sm" variant="secondary" onClick={() => onCopy(r)}>
              {copiedId === r.id ? <Check className="w-4 h-4 mr-1" /> : <Copy className="w-4 h-4 mr-1" />}
              {copiedId === r.id ? "Copied" : "Copy"}
            </Button>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}