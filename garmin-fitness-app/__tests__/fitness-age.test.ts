import { describe, it, expect } from 'vitest';
import { fitnessAgeLabel, huntFitnessAge } from '@/lib/fitness-age';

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
