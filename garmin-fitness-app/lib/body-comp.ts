// Guards for body-composition charts: one typing slip must not set the axis.

export type BodyMetric = 'fat' | 'muscle' | 'water' | 'bone' | 'weight' | 'waist';

/** Outside these a reading is a typing or device error, not a body. */
export const PLAUSIBLE: Record<BodyMetric, [number, number]> = {
  fat: [3, 60], muscle: [15, 90], water: [30, 75], bone: [1, 6], weight: [35, 250], waist: [50, 200],
};

/** Null for missing, zero (failed impedance reading) and impossible values. */
export function plausible(metric: BodyMetric, v: number | null | undefined): number | null {
  const [low, high] = PLAUSIBLE[metric];
  return v != null && v >= low && v <= high ? v : null;
}

/** A recorded value that is not zero or missing, but cannot be right. */
export function isImpossible(metric: BodyMetric, v: number | null | undefined): boolean {
  return v != null && v > 0 && plausible(metric, v) === null;
}

/** Y axis that fits the data tightly, with a little headroom. */
export function tightDomain(values: (number | null)[]): [number, number] | ['auto', 'auto'] {
  const v = values.filter((x): x is number => x != null);
  if (!v.length) return ['auto', 'auto'];
  const min = Math.min(...v), max = Math.max(...v);
  const pad = Math.max((max - min) * 0.1, 0.5);
  const r = (x: number) => Math.round(x * 10) / 10;
  return [r(min - pad), r(max + pad)];
}

/** WHO bands. */
export function bmiCategory(bmi: number): string {
  if (bmi < 18.5) return 'Underweight';
  if (bmi < 25) return 'Normal weight';
  if (bmi < 30) return 'Overweight';
  return 'Obese';
}

/** Waist action levels (WHO / IDF): increased risk, then high risk. */
export function waistLimits(sex: 'male' | 'female'): { increased: number; high: number } {
  return sex === 'male' ? { increased: 94, high: 102 } : { increased: 80, high: 88 };
}

/** The waist in force on a date: the latest reading on or before it, else the fallback. */
export function waistAsOf(readings: { date: string; waist_cm?: number | null }[], date: string, fallback: number | null): number | null {
  let best: { date: string; v: number } | null = null;
  for (const r of readings) {
    const d = r.date.slice(0, 10);
    const v = plausible('waist', r.waist_cm);
    if (v != null && d <= date && (!best || d > best.date)) best = { date: d, v };
  }
  return best?.v ?? fallback;
}
