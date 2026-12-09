import { Sunrise, Sun, Moon } from "lucide-react";

// The three meal slots a day on the family calendar is split into.
export const MEAL_TYPES = [
  { value: "breakfast", label: "Breakfast", Icon: Sunrise },
  { value: "lunch", label: "Lunch", Icon: Sun },
  { value: "dinner", label: "Dinner", Icon: Moon },
];

// Older meals were saved without a slot, so they land in dinner.
export const mealTypeOf = (meal) =>
  MEAL_TYPES.some((t) => t.value === meal?.meal_type) ? meal.meal_type : "dinner";

export const mealTypeLabel = (value) =>
  MEAL_TYPES.find((t) => t.value === value)?.label || "Dinner";