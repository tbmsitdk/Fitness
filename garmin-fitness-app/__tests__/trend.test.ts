import { describe, it, expect } from 'vitest';
import { describeTrend, fullWeeks, summariseTrend } from '@/lib/trend';

describe('summariseTrend', () => {
  it('names the direction of a noisy series', () => {
    const up = summariseTrend([40, 90, 35, 95, 60, 100, 55, 110])!;
    expect(up.direction).toBe('increasing');
    expect(describeTrend(up, '%')).toContain('↗ Increasing (+');
    expect(summariseTrend([9, 8, 7, 5, 4])!.direction).toBe('decreasing');
  });
  it('calls drift far smaller than the daily swing flat (body battery 57 → 55)', () => {
    const swinging = Array.from({ length: 100 }, (_, i) => (i % 2 ? 90 : 25) - i * 0.02);
    expect(summariseTrend(swinging)!.direction).toBe('flat');
  });
  it('says nothing on too little data, and skips gaps', () => {
    expect(summariseTrend([50, 60])).toBeNull();
    expect(summariseTrend([1, null, 3, undefined, 5])!.change).toBe(4);
  });
});

describe('fullWeeks', () => {
  it('drops the week in progress and puts the rest in time order', () => {
    const now = new Date('2026-12-20T12:00:00Z');
    expect(fullWeeks(['2026-12-14', '2026-12-07', '2026-11-30'], w => w, now)).toEqual(['2026-11-30', '2026-12-07']);
  });
});
