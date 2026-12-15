import React from "react";
import StarRating from "@/components/recipes/StarRating";

export default function RecipeRating({ count = 0, average = 0, myRating = 0, onRate }) {
  return (
    <div className="mt-1.5 space-y-0.5">
      <div className="flex items-center gap-1.5">
        <StarRating value={average} readOnly />
        {count > 0 ? (
          <>
            <span className="text-xs sm:text-sm font-semibold">{average.toFixed(1)}</span>
            <span className="text-xs text-muted-foreground">
              ({count} {count === 1 ? "rating" : "ratings"})
            </span>
          </>
        ) : (
          <span className="text-xs text-muted-foreground">No ratings yet</span>
        )}
      </div>
      <div className="flex items-center gap-1">
        <span className="text-xs text-muted-foreground">
          {myRating > 0 ? `Your rating: ${myRating}` : "Rate it"}
        </span>
        <StarRating value={myRating} onChange={onRate} />
      </div>
    </div>
  );
}