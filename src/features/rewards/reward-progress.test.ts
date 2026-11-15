import { describe, expect, it } from 'vitest';
import { getRewardProgress } from './reward-progress';

describe('getRewardProgress', () => {
  it('calcule la progression dans le grade courant', () => {
    expect(getRewardProgress(750, { key: 'attentive', minimum: 500, next_key: 'protector', next_minimum: 1500 })).toEqual({
      progress: 0.25, remaining: 750, nextLevelKey: 'protector',
    });
  });

  it('borne la progression et gère le dernier grade', () => {
    expect(getRewardProgress(5000, { key: 'guardian', minimum: 3500, next_key: null, next_minimum: null })).toEqual({
      progress: 1, remaining: 0, nextLevelKey: null,
    });
  });
});
