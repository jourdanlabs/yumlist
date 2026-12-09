import React from "react";
import { format } from "date-fns";
import { Plus, X } from "lucide-react";
import { MEAL_TYPES, mealTypeOf } from "@/lib/mealTypes";

export default function MealDayCard({ day, meals, isToday, onAdd, onRemove }) {
  const iso = format(day, "yyyy-MM-dd");

  return (
    <div
      className={`rounded-2xl border p-3 flex flex-col gap-2 ${
        isToday ? "border-green-600 bg-green-50 dark:bg-green-950/30" : "border-border bg-card"
      }`}
    >
      <div className="flex items-baseline justify-between gap-2">
        <span
          className={`text-xs font-semibold uppercase tracking-wide ${
            isToday ? "text-green-700 dark:text-green-400" : "text-muted-foreground"
          }`}
        >
          {format(day, "EEE")}
        </span>
        <span className={`text-sm font-semibold ${isToday ? "text-green-700 dark:text-green-400" : ""}`}>
          {format(day, "MMM d")}
        </span>
      </div>

      <div className="space-y-2.5 flex-1">
        {MEAL_TYPES.map(({ value, label, Icon }) => {
          const slotMeals = meals.filter((meal) => mealTypeOf(meal) === value);
          return (
            <div key={value} className="space-y-1">
              <div className="flex items-center justify-between gap-1">
                <span className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                  <Icon className="w-3 h-3" /> {label}
                </span>
                <button
                  type="button"
                  onClick={() => onAdd(iso, value)}
                  aria-label={`Add ${label.toLowerCase()}`}
                  className="shrink-0 w-6 h-6 rounded-md flex items-center justify-center text-muted-foreground hover:bg-accent hover:text-foreground transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>

              {slotMeals.map((meal) => (
                <div
                  key={meal.id}
                  className="flex items-start gap-1 rounded-lg bg-orange-100 dark:bg-orange-950/40 pl-2 pr-1 py-1.5"
                >
                  <span className="text-sm font-medium leading-tight flex-1 min-w-0 break-words text-orange-900 dark:text-orange-100">
                    {meal.recipe_title}
                  </span>
                  <button
                    type="button"
                    onClick={() => onRemove(meal)}
                    aria-label={`Remove ${meal.recipe_title}`}
                    className="shrink-0 w-6 h-6 rounded-md flex items-center justify-center text-orange-900/60 dark:text-orange-100/60 hover:text-orange-900 dark:hover:text-orange-100 hover:bg-orange-200 dark:hover:bg-orange-900/50"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          );
        })}
      </div>
    </div>
  );
}