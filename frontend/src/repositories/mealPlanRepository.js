/**
 * Meal-plan repository helpers. Plans are read in ascending ID order so bill
 * calculation uses the same deterministic rate selection as the migration plan.
 */

import { createRepository } from './baseRepository.js';

/** Maps a stored meal plan to the snake_case shape returned by the old API. */
export function toMealPlanDto(record) {
  if (!record) {
    return null;
  }
  return {
    id: record.id,
    plan_name: record.planName,
    monthly_rate: record.monthlyRate,
    per_meal_rate: record.perMealRate ?? null,
  };
}

export function createMealPlanRepository(draft) {
  const repository = createRepository(draft, 'mealPlans');

  function listOrdered() {
    return repository.list().sort((left, right) => left.id - right.id);
  }

  return {
    ...repository,

    list() {
      return listOrdered();
    },

    /** Lowest-ID plan that defines a per-meal rate, or null. */
    firstWithPerMealRate() {
      return listOrdered().find(
        (record) => record.perMealRate !== null && record.perMealRate !== undefined,
      ) ?? null;
    },

    toDto(record) {
      return toMealPlanDto(record);
    },
  };
}
