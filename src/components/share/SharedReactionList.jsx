import React from "react";
import { Card, CardContent } from "@/components/ui/card";
import { ThumbsUp, ThumbsDown } from "lucide-react";

export default function SharedReactionList({ items, kind }) {
  const isLike = kind === "like";
  const Icon = isLike ? ThumbsUp : ThumbsDown;
  const color = isLike
    ? "text-green-600 dark:text-green-400"
    : "text-red-600 dark:text-red-400";

  if (items.length === 0) {
    return (
      <p className="text-sm text-muted-foreground py-8 text-center">
        No {isLike ? "likes" : "dislikes"} shared yet.
      </p>
    );
  }

  const groups = items.reduce((acc, it) => {
    const key = it.category || (it.target_type === "item" ? "Uncategorized" : "Recipes");
    const group = acc.find((g) => g.name === key);
    if (group) group.items.push(it);
    else acc.push({ name: key, items: [it] });
    return acc;
  }, []).sort((a, b) => a.name.localeCompare(b.name));

  return (
    <div className="space-y-5">
      {groups.map((group) => (
        <div key={group.name} className="space-y-2">
          <div className="flex items-center gap-2">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              {group.name}
            </h3>
            <span className="text-xs text-muted-foreground">({group.items.length})</span>
          </div>
          {group.items.map((it) => (
            <Card key={it.id}>
              <CardContent className="py-3 px-4 flex items-center gap-3">
                <Icon className={`w-4 h-4 shrink-0 ${color}`} />
                <div className="min-w-0">
                  <div className="font-medium text-sm truncate">{it.name}</div>
                  <div className="text-xs text-muted-foreground truncate">
                    {it.target_type === "item" ? "Pantry item" : "Recipe"}
                    {it.member_name ? ` · ${it.member_name}` : ""}
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ))}
    </div>
  );
}