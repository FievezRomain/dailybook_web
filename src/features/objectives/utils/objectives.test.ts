import { describe, expect, it } from 'vitest';

import type { Objective } from '../types/objective';
import { filterInProgress, isObjectiveCompleted, isObjectiveExpired, isObjectiveInProgress } from './objectives';

function objective(status: Objective['status'], datefin: string | undefined, states: boolean[]): Objective {
  return {
    id: 1,
    title: 'Progression',
    status,
    animaux: [],
    datefin,
    sousetapes: states.map((state, index) => ({ id: index + 1, etape: `Étape ${index + 1}`, state, order: index + 1 })),
  };
}

describe('objective business status', () => {
  it('affiche les objectifs indiqués en cours par FastAPI, même sans échéance', () => {
    expect(isObjectiveInProgress(objective('in_progress', '2026-10-07', [true, false]))).toBe(true);
    expect(isObjectiveInProgress(objective('in_progress', undefined, [false]))).toBe(true);
    expect(isObjectiveInProgress(objective('expired', '2026-10-06', [false]))).toBe(false);
    expect(isObjectiveInProgress(objective('completed', undefined, [true]))).toBe(false);
  });

  it('distinguishes completed and expired objectives', () => {
    expect(isObjectiveCompleted(objective('completed', '2026-10-06', [true, true]))).toBe(true);
    expect(isObjectiveExpired(objective('expired', '2026-10-06', [true, false]))).toBe(true);
    expect(filterInProgress([
      objective('expired', '2026-10-06', [false]),
      { ...objective('in_progress', undefined, [false]), id: 2 },
    ]).map(({ id }) => id)).toEqual([2]);
  });
});
