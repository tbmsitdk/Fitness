import { describe, it, expect } from 'vitest';
import { fitnessAgeLabel, huntFitnessAge, huntVo2peak, missingHuntInputs } from '@/lib/fitness-age';

describe('HUNT fitness age', () => {
  it('returns the band middle at a published average', () => {
    expect(huntFitnessAge(42.6, 'male')).toEqual({ age: 55, bound: null });
    expect(huntFitnessAge(38.4, 'female')).toEqual({ age: 45, bound: null });
  });
  it('interpolates: a man with VO2max 42 is about 57', () => {
    expect(huntFitnessAge(42, 'male')?.age).toBe(57);
  });
  it('does not extrapolate beyond the table', () => {
    expect(fitnessAgeLabel(huntFitnessAge(60, 'male')!)).toBe('under 25');
    expect(fitnessAgeLabel(huntFitnessAge(30, 'male')!)).toBe('over 75');
  });
  it('is unknown without a real reading', () => {
    expect(huntFitnessAge(0, 'male')).toBeNull();
  });
});

describe('HUNT non-exercise model (all inputs)', () => {
  const me = { sex: 'male' as const, age: 57, waistCm: 90, restingHr: 54, paFrequency: 2, paIntensity: 5, paDuration: 1.5 };
  it('matches the published equation: 100.27 − age − waist − RHR + activity', () => {
    // 100.27 − 16.872 − 33.21 − 8.37 + 3.39 = 45.2
    expect(huntVo2peak(me)).toEqual({ vo2: 45.2, see: 5.7 });
  });
  it('reproduces the worked example of a 40-year-old (49.3)', () => {
    expect(huntVo2peak({ ...me, age: 40, restingHr: 60 })?.vo2).toBe(49.3);
  });
  it('gives nothing, and says what is missing, rather than guessing', () => {
    expect(huntVo2peak({ ...me, waistCm: null })).toBeNull();
    expect(missingHuntInputs({ ...me, waistCm: null, paDuration: null })).toEqual(['waist measurement', 'the three exercise questions']);
  });
  it('rejects a waist typed in the wrong unit', () => {
    expect(huntVo2peak({ ...me, waistCm: 35 })).toBeNull();
  });
});
