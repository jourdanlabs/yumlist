import React from "react";
import { Image } from "@/components/ui/image";
import { itemMatchesAllergen } from "@/lib/allergenMatch";

// Full details of a recipe found in search: ingredients and step-by-step method.
// When avoidNames is given, ingredients that match the family's dislikes or
// allergies are highlighted with the tracked item that caused the match.
export default function RecipePreview({ recipe, avoidNames }) {
  const steps = (recipe.instructions || "")
    .split(/\r?\n+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const avoid = avoidNames instanceof Set ? [...avoidNames] : avoidNames || [];
  const avoidHits = (ingredient) =>
    avoid.filter((name) => itemMatchesAllergen(ingredient, name));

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
          {(recipe.ingredients || []).map((ing, i) => {
            const hits = avoidHits(ing);
            if (hits.length === 0) return <li key={i}>{ing}</li>;
            return (
              <li key={i} className="rounded bg-red-50 px-1 text-red-800">
                <span className="font-medium">{ing}</span>
                <span className="ml-1 text-xs text-red-700">
                  (avoids: {hits.join(", ")})
                </span>
              </li>
            );
          })}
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