import React from "react";
import { ArrowUpDown } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export const RECIPE_SORT_OPTIONS = [
  { value: "newest", label: "Newest added" },
  { value: "rating_desc", label: "Highest rating" },
  { value: "rating_asc", label: "Lowest rating" },
  { value: "popular", label: "Highest popularity" },
  { value: "voted", label: "Most voted" },
];

export default function RecipeSortSelect({ value, onChange }) {
  return (
    <div className="flex items-center gap-2">
      <ArrowUpDown className="w-4 h-4 text-muted-foreground" />
      <span className="hidden sm:inline text-xs sm:text-sm text-muted-foreground">Sort</span>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger className="w-[190px]">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {RECIPE_SORT_OPTIONS.map((o) => (
            <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}