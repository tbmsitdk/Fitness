import { describe, it, expect } from 'vitest';
import { bmiCategory, isImpossible, plausible, tightDomain } from '@/lib/body-comp';

// Regression: one muscle-mass entry of ~360 kg stretched the axis to 360 and
// flattened the real 30–36 kg readings into a line at the bottom.
describe('body composition axis', () => {
  const readings = [30.4, 31, 360, 35.2, 35];

  it('drops the impossible reading and fits the axis to the rest', () => {
    const vals = readings.map(v => plausible('muscle', v));
    expect(vals).toEqual([30.4, 31, null, 35.2, 35]);
    const [low, high] = tightDomain(vals) as [number, number];
    expect(low).toBeGreaterThan(29);
    expect(high).toBeLessThan(37);
  });
  it('reports it rather than hiding it silently; zero is just a failed reading', () => {
    expect(isImpossible('muscle', 360)).toBe(true);
    expect(isImpossible('muscle', 0)).toBe(false);
    expect(isImpossible('muscle', null)).toBe(false);
  });
  it('gives a flat series some height, and no data an automatic axis', () => {
    expect(tightDomain([57.5, 57.5])).toEqual([57, 58]);
    expect(tightDomain([null])).toEqual(['auto', 'auto']);
  });
});

describe('benchmark lines stay on the chart', () => {
  it('reaches the muscle benchmarks (33 and 44 kg) without the 360 kg slip', () => {
    const vals = [30.4, 360, 35].map(v => plausible('muscle', v));
    const [low, high] = tightDomain([...vals, 44, 33]) as [number, number];
    expect(low).toBeLessThan(30.4);
    expect(high).toBeGreaterThan(44);
    expect(high).toBeLessThan(50);
  });
});

describe('BMI band', () => {
  it('labels the WHO ranges at their edges', () => {
    expect([18.4, 24.4, 25, 30].map(bmiCategory)).toEqual(['Underweight', 'Normal weight', 'Overweight', 'Obese']);
  });
});
