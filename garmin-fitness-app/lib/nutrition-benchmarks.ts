// Guideline bands for the nutrition trend charts, scaled to the person.
// Reference ranges, not targets: they shade a chart, they never score a day.

import type { TotalKey } from '@/lib/nutrition-history';

export interface Benchmark { low: number; high: number; note: string }

export interface BenchmarkInput {
  /** Latest known body weight. Null → no protein band (unknown, not guessed). */
  weightKg: number | null;
  sex: 'male' | 'female';
  /** Mean calories over complete days. Null → no calorie-share bands. */
  avgKcal: number | null;
}

const round = (v: number) => Math.round(v);

export function benchmarkFor(key: TotalKey, i: BenchmarkInput): Benchmark | null {
  switch (key) {
    case 'protein_g':
      return i.weightKg == null ? null : {
        low: round(i.weightKg * 1.2), high: round(i.weightKg * 1.6),
        note: `Shaded: 1.2–1.6 g per kg body weight (${round(i.weightKg)} kg), the range for people who train regularly.`,
      };
    case 'fibre_g': {
      const [low, high] = i.sex === 'male' ? [30, 38] : [25, 32];
      return { low, high, note: `Shaded: ${low}–${high} g a day, the adult ${i.sex} guideline.` };
    }
    case 'added_sugar_g':
      return i.avgKcal == null ? null : {
        low: 0, high: round(i.avgKcal * 0.10 / 4),
        note: `Shaded: under 10% of calories (about ${round(i.avgKcal * 0.10 / 4)} g at your average intake), WHO. Under 5% is better still.`,
      };
    case 'sat_fat_g':
      return i.avgKcal == null ? null : {
        low: 0, high: round(i.avgKcal * 0.10 / 9),
        note: `Shaded: under 10% of calories (about ${round(i.avgKcal * 0.10 / 9)} g at your average intake). Tracked from Dec 2026; earlier days are unknown, not zero.`,
      };
    case 'fat_kcal_pct':
      return { low: 25, high: 40, note: 'Shaded: 25–40% of calories, the Nordic recommendation.' };
    default:
      return null;
  }
}
