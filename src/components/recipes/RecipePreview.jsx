import React from "react";
import { Image } from "@/components/ui/image";

// Full details of a recipe found in search: ingredients and step-by-step method.
export default function RecipePreview({ recipe }) {
  const steps = (recipe.instructions || "")
    .split(/\r?\n+/)
    .map((s) => s.trim())
    .filter(Boolean);

  return (
    <div className="mt-3 space-y-3 border-t border-border pt-3">
      {recipe.image_url && (
        <div className="aspect-[16/9] w-full overflow-hidden rounded-lg bg-muted">
          <Image src={recipe.image_url} alt={recipe.title} className="w-full h-full" fittingType="cover" />
        </div>
      )}

      <div>
        <h4 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-1">Ingredients</h4>
        <ul className="list-disc pl-5 space-y-0.5 text-sm">
          {(recipe.ingredients || []).map((ing, i) => (
            <li key={i}>{ing}</li>
          ))}
        </ul>
      </div>

      {steps.length > 0 && (
        <div>
          <h4 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-1">Instructions</h4>
          <ol className="list-decimal pl-5 space-y-1 text-sm">
            {steps.map((step, i) => (
              <li key={i}>{step}</li>
            ))}
          </ol>
        </div>
      )}
    </div>
  );
}