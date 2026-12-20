// Fitness age: the age whose average VO2max equals yours.
// Reference: Loe et al. 2013, PLoS One 8(5):e64319, Table 2 (HUNT3, 3816 healthy
// Norwegians). Values are placed at the middle of each age band.

export const HUNT_NORMS: Record<'male' | 'female', [age: number, vo2max: number][]> = {
  male:   [[25, 54.4], [35, 49.1], [45, 47.2], [55, 42.6], [65, 39.2], [75, 35.3]],
  female: [[25, 43.0], [35, 40.0], [45, 38.4], [55, 34.4], [65, 31.1], [75, 28.3]],
};

export interface FitnessAge {
  age: number;
  /** Set when VO2max is beyond the table, so the true figure is at least this far out. */
  bound: 'under' | 'over' | null;
}

export function huntFitnessAge(vo2max: number, sex: 'male' | 'female'): FitnessAge | null {
  if (!Number.isFinite(vo2max) || vo2max <= 0) return null;
  const t = HUNT_NORMS[sex];
  if (vo2max > t[0][1]) return { age: t[0][0], bound: 'under' };
  if (vo2max < t[t.length - 1][1]) return { age: t[t.length - 1][0], bound: 'over' };
  const i = t.findIndex((p, n) => n > 0 && vo2max >= p[1]);
  const [a0, v0] = t[i - 1], [a1, v1] = t[i];
  return { age: Math.round(a0 + ((v0 - vo2max) / (v0 - v1)) * (a1 - a0)), bound: null };
}

export function fitnessAgeLabel(f: FitnessAge): string {
  return f.bound === 'under' ? `under ${f.age}` : f.bound === 'over' ? `over ${f.age}` : String(f.age);
}
