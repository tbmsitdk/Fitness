import { describe, it, expect } from 'vitest';
import { benchmarkFor } from '@/lib/nutrition-benchmarks';

const me = { weightKg: 85, sex: 'male' as const, avgKcal: 2509 };

describe('nutrition benchmarks', () => {
  it('scales protein to body weight', () => {
    expect(benchmarkFor('protein_g', me)).toMatchObject({ low: 102, high: 136 });
  });
  it('caps added sugar at 10% of calories (2509 kcal → 63 g, the figure users see)', () => {
    expect(benchmarkFor('added_sugar_g', me)?.high).toBe(63);
  });
  it('caps saturated fat at 10% of calories (→ 28 g)', () => {
    expect(benchmarkFor('sat_fat_g', me)?.high).toBe(28);
  });
  it('uses 30–38 g fibre for men, lower for women', () => {
    expect(benchmarkFor('fibre_g', me)).toMatchObject({ low: 30, high: 38 });
    expect(benchmarkFor('fibre_g', { ...me, sex: 'female' })).toMatchObject({ low: 25, high: 32 });
  });
  it('fat share is the Nordic 25–40%', () => {
    expect(benchmarkFor('fat_kcal_pct', me)).toMatchObject({ low: 25, high: 40 });
  });
  it('draws nothing when the personal input is unknown, rather than guessing', () => {
    expect(benchmarkFor('protein_g', { ...me, weightKg: null })).toBeNull();
    expect(benchmarkFor('added_sugar_g', { ...me, avgKcal: null })).toBeNull();
    expect(benchmarkFor('kcal', me)).toBeNull();
  });
});
