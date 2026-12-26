import React from "react";
import { Button } from "@/components/ui/button";
import { ThumbsUp, Users, X, Search } from "lucide-react";
import { categoryStyle } from "@/lib/groceryCategories";

const MODES = [
  { v: "off", label: "Off" },
  { v: "one", label: "Any member" },
  { v: "all", label: "All members" },
];

export default function RecipeFilters({
  categories,
  selectedCategories,
  onToggleCategory,
  matchMode,
  onMatchModeChange,
  likeUserCount,
  likeItemCount,
  onClear,
  activeCount,
  onSearch,
}) {
  return (
    <div className="rounded-xl border border-border bg-card p-3 sm:p-4 space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <div className="text-sm font-medium text-muted-foreground flex items-center gap-1.5">
            <ThumbsUp className="w-3.5 h-3.5" /> Family likes
          </div>
          <div className="flex flex-wrap gap-2">
            {MODES.map((opt) => (
              <button
                key={opt.v}
                type="button"
                onClick={() => onMatchModeChange(opt.v)}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs sm:text-sm font-medium transition-colors min-h-[44px] ${
                  matchMode === opt.v
                    ? "bg-primary text-primary-foreground border-primary"
                    : "bg-card text-muted-foreground border-border hover:text-foreground"
                }`}
              >
                {opt.v === "all" && <Users className="w-3.5 h-3.5" />}
                {opt.label}
              </button>
            ))}
          </div>
          <p className="text-xs sm:text-sm text-muted-foreground">
            {likeUserCount > 0
              ? `${likeUserCount} ${likeUserCount === 1 ? "member" : "members"} · ${likeItemCount} liked ${likeItemCount === 1 ? "item" : "items"}`
              : "No likes yet — tap the thumbs-up on pantry items first."}
          </p>
        </div>

        <div className="space-y-2">
          <div className="text-sm font-medium text-muted-foreground">Category</div>
          {categories.length === 0 ? (
            <p className="text-xs sm:text-sm text-muted-foreground">No categories from your pantry items yet.</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {categories.map((cat) => {
                const active = selectedCategories.includes(cat);
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => onToggleCategory(cat)}
                    className={`rounded-full border px-2.5 py-1.5 text-xs sm:text-sm font-medium transition-colors min-h-[44px] ${
                      active ? "border-primary ring-2 ring-primary/40" : "border-border"
                    } ${categoryStyle(cat)}`}
                  >
                    {cat}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Button
          onClick={onSearch}
          disabled={matchMode === "off"}
          className="w-full sm:w-auto bg-green-600 text-white border-green-600 hover:bg-green-700 hover:text-white"
        >
          <Search className="w-4 h-4 mr-1" /> Search recipes
        </Button>
        <p className="text-xs text-muted-foreground">
          {matchMode === "off"
            ? "Pick a family-likes option to search."
            : "Searches for new recipes that match these likes."}
        </p>
      </div>

      {activeCount > 0 && (
        <Button variant="ghost" size="sm" onClick={onClear} className="h-8 px-2 text-xs">
          <X className="w-3 h-3 mr-1" /> Clear
        </Button>
      )}
    </div>
  );
}