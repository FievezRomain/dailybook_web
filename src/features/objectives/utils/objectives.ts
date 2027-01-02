import type { Objective } from "@/features/objectives/types/objective";

export function isObjectiveCompleted(objective: Objective) {
  return objective.status === 'completed';
}

export function isObjectiveInProgress(objective: Objective) {
  return objective.status === 'in_progress';
}

export function isObjectiveExpired(objective: Objective) {
  return objective.status === 'expired';
}

export const filterInProgress = (goals: Objective[]) => goals.filter(isObjectiveInProgress);
