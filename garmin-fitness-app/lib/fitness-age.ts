import type { WellnessRecord } from '@/types';
import { getAgeAsOf, type UserSettings } from '@/lib/settings';
import { waistAsOf } from '@/lib/body-comp';
import { INPUT_WINDOW_DAYS, windowedValue } from '@/lib/longevity';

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

// Non-exercise estimate of VO2peak (Nes et al. 2011, HUNT). The paper is not open
// access: coefficients and errors are as reprinted by three independent sources.
const NES = {
  male:   { base: 100.27, age: 0.296, waist: 0.369, rhr: 0.155, activity: 0.226, see: 5.70 },
  female: { base: 74.736, age: 0.247, waist: 0.259, rhr: 0.114, activity: 0.198, see: 5.14 },
};

export interface HuntInputs {
  sex: 'male' | 'female';
  age: number;
  waistCm: number | null;
  restingHr: number | null;
  /** frequency 0–3, intensity 0/5/10, duration 1/1.5 — multiplied to a 0–45 index. */
  paFrequency: number | null;
  paIntensity: number | null;
  paDuration: number | null;
}

/** Null unless every input is known: a guessed waist would look like a measurement. */
export function huntVo2peak(i: HuntInputs): { vo2: number; see: number } | null {
  const { waistCm, restingHr, paFrequency, paIntensity, paDuration } = i;
  if (waistCm == null || restingHr == null || paFrequency == null || paIntensity == null || paDuration == null) return null;
  if (waistCm < 50 || waistCm > 200 || restingHr < 30 || restingHr > 120) return null;
  const c = NES[i.sex];
  const vo2 = c.base - c.age * i.age - c.waist * waistCm - c.rhr * restingHr + c.activity * paFrequency * paIntensity * paDuration;
  return { vo2: Math.round(vo2 * 10) / 10, see: c.see };
}

export function missingHuntInputs(i: HuntInputs): string[] {
  return [
    i.waistCm == null && 'waist measurement',
    (i.paFrequency == null || i.paIntensity == null || i.paDuration == null) && 'the three exercise questions',
    i.restingHr == null && 'resting heart rate (needs a Garmin sync)',
  ].filter((x): x is string => !!x);
}

export interface HuntPoint {
  date: string;
  actual: number;
  /** Fitness age from the watch's VO2max; null in months without a reading. */
  watch: number | null;
  /** Fitness age from the questionnaire model; null until every input is answered. */
  questionnaire: number | null;
}

/** One point per month, each using the readings available at that month's last reading. */
export function huntHistory(wellness: WellnessRecord[], settings: UserSettings, cutoff: Date): HuntPoint[] {
  const day = (w: WellnessRecord) => w.date.slice(0, 10);
  const lastOfMonth = new Map<string, string>();
  for (const w of wellness) {
    if ((w.vo2max != null || w.resting_hr != null) && day(w) > (lastOfMonth.get(day(w).slice(0, 7)) ?? '')) {
      lastOfMonth.set(day(w).slice(0, 7), day(w));
    }
  }
  return [...lastOfMonth.values()].sort().filter(d => new Date(d) >= cutoff).flatMap(date => {
    const at = new Date(`${date}T23:59:59`);
    const upTo = wellness.filter(w => day(w) <= date);
    const read = (pick: (w: WellnessRecord) => number | null | undefined, days: number) =>
      windowedValue(upTo.map(w => ({ date: w.date, value: pick(w) ?? null })), days, at.getTime());
    const vo2 = read(w => w.vo2max, INPUT_WINDOW_DAYS.vo2max);
    const rhr = read(w => w.resting_hr, INPUT_WINDOW_DAYS.restingHr);
    const actual = getAgeAsOf(settings, at);
    const est = huntVo2peak({
      sex: settings.sex, age: actual, waistCm: waistAsOf(wellness, date, settings.waistCm), restingHr: rhr.stale ? null : rhr.value,
      paFrequency: settings.paFrequency, paIntensity: settings.paIntensity, paDuration: settings.paDuration,
    });
    // A stale reading is not this month's figure: leave the gap.
    const watch = vo2.value == null || vo2.stale ? null : huntFitnessAge(vo2.value, settings.sex)?.age ?? null;
    const questionnaire = est ? huntFitnessAge(est.vo2, settings.sex)?.age ?? null : null;
    return watch == null && questionnaire == null ? [] : [{ date, actual, watch, questionnaire }];
  });
}
