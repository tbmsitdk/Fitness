import { describe, it, expect } from 'vitest';
import { describeTrend, fittedLine, fullWeeks, movingAverage, summariseTrend } from '@/lib/trend';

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

describe('trend shows where the line starts and ends', () => {
  it('a steady 50 to 40 fall reads "50 → 40"', () => {
    const t = summariseTrend([50, 48, 46, 44, 42, 40])!;
    expect(t.start).toBeCloseTo(50); expect(t.end).toBeCloseTo(40);
    expect(describeTrend(t, 'ms')).toBe('↘ Decreasing (−10 ms over this period, 50 → 40 ms)');
  });
  it('flat series also show the level', () => {
    expect(describeTrend(summariseTrend([26, 34, 30, 30, 34, 26])!, 'ms')).toBe('→ Roughly flat over this period (30 → 30 ms)');
  });
});

describe('moving average and fitted line', () => {
  it('averages the last 7 entries, using fewer at the start', () => {
    expect(movingAverage([10, 20, 30])).toEqual([10, 15, 20]);
    expect(movingAverage([1, 1, 1, 1, 1, 1, 1, 8], 7)[7]).toBeCloseTo(2);
  });
  it('fits a straight line through noisy calories', () => {
    const line = fittedLine([2000, 2600, 1800, 2800, 2200, 3000]);
    expect(line).toHaveLength(6);
    expect(line[5]).toBeGreaterThan(line[0]);
    expect(line[2] - line[1]).toBeCloseTo(line[3] - line[2]);
  });
  it('gives no line from fewer than 3 points', () => {
    expect(fittedLine([1, 2])).toEqual([]);
  });
});
