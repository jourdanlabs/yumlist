import React from "react";
import { Badge } from "@/components/ui/badge";
import { ingredientMatch } from "@/lib/ingredientMatch";

// Match badges for a recipe against one family's likes and their dislikes/allergies.
export default function TasteMatchBadges({ ingredients, likedNames, avoidNames }) {
  const likes = ingredientMatch(ingredients, likedNames);
  const avoid = ingredientMatch(ingredients, avoidNames);
  const hasLikes = (likedNames?.size ?? likedNames?.length ?? 0) > 0;

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Badge
        className={
          !hasLikes
            ? "bg-muted text-muted-foreground border-border"
            : likes.percent >= 50
            ? "bg-green-100 text-green-800 border-green-300"
            : "bg-amber-100 text-amber-800 border-amber-300"
        }
      >
        {!hasLikes
          ? "No likes to compare"
          : likes.total === 0
          ? "No ingredients listed"
          : `${likes.percent}% like match`}
      </Badge>
      {avoid.matched > 0 && (
        <Badge className="bg-red-100 text-red-800 border-red-300">
          {avoid.percent}% dislike or allergy match
        </Badge>
      )}
      {avoid.matched > 0 && (
        <span className="text-xs text-red-700">
          {avoid.matched} of {avoid.total} ingredients are on their avoid list
        </span>
      )}
    </div>
  );
}