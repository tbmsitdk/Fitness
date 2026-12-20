// Guards for body-composition charts: one typing slip must not set the axis.

export type BodyMetric = 'fat' | 'muscle' | 'water' | 'bone' | 'weight';

/** Outside these a reading is a typing or device error, not a body. */
export const PLAUSIBLE: Record<BodyMetric, [number, number]> = {
  fat: [3, 60], muscle: [15, 90], water: [30, 75], bone: [1, 6], weight: [35, 250],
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
