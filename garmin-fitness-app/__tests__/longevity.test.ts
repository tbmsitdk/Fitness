import { describe, it, expect } from 'vitest';
import {
  interpolateScore, restingHrScore, rhrTrendBonus, muscleMassScore,
  sleepScore, activeMinutesScore, compositeScore, windowedValue, median,
} from '@/lib/longevity';
import {
  rhrScore, bodyFatScore, activeMinutesScore as cardioActiveScore, computeCardioAge,
} from '@/lib/cardio-age';

describe('interpolateScore', () => {
  const anchors: [number, number][] = [[0, 0], [10, 50], [20, 100]];

  it('returns the anchor value exactly at an anchor', () => {
    expect(interpolateScore(10, anchors)).toBe(50);
  });

  it('interpolates linearly between anchors', () => {
    expect(interpolateScore(5, anchors)).toBe(25);
    expect(interpolateScore(15, anchors)).toBe(75);
  });

  it('clamps outside the range instead of extrapolating', () => {
    expect(interpolateScore(-100, anchors)).toBe(0);
    expect(interpolateScore(1000, anchors)).toBe(100);
  });

  it('handles an empty anchor list', () => {
    expect(interpolateScore(5, [])).toBe(0);
  });
});

describe('restingHrScore', () => {
  it('keeps the old band edges as its anchors', () => {
    expect(restingHrScore(50)).toBe(100);
    expect(restingHrScore(55)).toBe(85);
    expect(restingHrScore(60)).toBe(70);
  });

  it('MOVES for a real improvement inside one old band', () => {
    // The bug: 54.8 and 52.9 both scored 85, so months of progress showed
    // nothing. They must now differ.
    const before = restingHrScore(54.8);
    const after = restingHrScore(52.9);
    expect(after).toBeGreaterThan(before);
    expect(after - before).toBeGreaterThan(2);
  });

  it('rewards a lower pulse monotonically', () => {
    const values = [70, 65, 60, 55, 50, 45];
    const scores = values.map(restingHrScore);
    for (let i = 1; i < scores.length; i++) {
      expect(scores[i]).toBeGreaterThanOrEqual(scores[i - 1]);
    }
  });
});

describe('rhrTrendBonus', () => {
  it('gives nothing for a flat or rising pulse', () => {
    expect(rhrTrendBonus(0)).toBe(0);
    expect(rhrTrendBonus(0.1)).toBe(0);
  });

  it('scales with how fast it is falling, rather than switching on', () => {
    // The old version flipped from 0 to +10 either side of -0.05.
    expect(rhrTrendBonus(-0.025)).toBeCloseTo(5, 1);
    expect(rhrTrendBonus(-0.05)).toBeCloseTo(10, 1);
  });

  it('caps the bonus', () => {
    expect(rhrTrendBonus(-5)).toBe(10);
  });

  it('ignores a non-finite slope', () => {
    expect(rhrTrendBonus(NaN)).toBe(0);
  });
});

describe('muscleMassScore', () => {
  it('keeps the old thresholds as anchors', () => {
    expect(muscleMassScore(33, 'male')).toBe(75);
    expect(muscleMassScore(38, 'male')).toBe(100);
  });

  it('credits progress between thresholds', () => {
    // 34.5 kg used to score the same as 33.0 — a 1.5 kg gain was invisible.
    expect(muscleMassScore(34.5, 'male')).toBeGreaterThan(muscleMassScore(33, 'male'));
  });

  it('uses different anchors by sex', () => {
    expect(muscleMassScore(30, 'female')).toBe(100);
    expect(muscleMassScore(30, 'male')).toBeLessThan(100);
  });
});

describe('sleepScore', () => {
  it('peaks across the 7-9 hour range', () => {
    expect(sleepScore(7)).toBe(100);
    expect(sleepScore(8)).toBe(100);
    expect(sleepScore(9)).toBe(100);
  });

  it('falls away on BOTH sides — more sleep is not always better', () => {
    expect(sleepScore(5.5)).toBeLessThan(100);
    expect(sleepScore(11)).toBeLessThan(100);
  });

  it('credits progress towards the target', () => {
    // 6.9h -> 7.7h crossed no old band edge below 7, so this must now move.
    expect(sleepScore(6.9)).toBeLessThan(sleepScore(7.4));
  });
});

describe('activeMinutesScore', () => {
  it('anchors on the public-health targets', () => {
    expect(activeMinutesScore(150)).toBe(70);
    expect(activeMinutesScore(300)).toBe(100);
  });

  it('credits the distance between 150 and 300 rather than flooring it', () => {
    const s = activeMinutesScore(237);
    expect(s).toBeGreaterThan(70);
    expect(s).toBeLessThan(100);
  });

  it('does not keep rewarding ever more volume', () => {
    expect(activeMinutesScore(900)).toBe(activeMinutesScore(300));
  });
});

describe('compositeScore', () => {
  it('weights components', () => {
    expect(compositeScore([{ score: 100, weight: 3 }, { score: 0, weight: 1 }])).toBe(75);
  });

  it('reweights over whatever is present', () => {
    // One component missing must not drag the total towards zero.
    expect(compositeScore([{ score: 80, weight: 25 }])).toBe(80);
  });

  it('is 0 with nothing to score', () => {
    expect(compositeScore([])).toBe(0);
  });
});

describe('the whole score responds to real change', () => {
  const build = (rhr: number, muscle: number, sleep: number, mins: number) => compositeScore([
    { score: 80, weight: 25 },
    { score: Math.min(100, restingHrScore(rhr)), weight: 25 },
    { score: muscleMassScore(muscle, 'male'), weight: 20 },
    { score: sleepScore(sleep), weight: 15 },
    { score: activeMinutesScore(mins), weight: 15 },
  ]);

  it('rises when several inputs improve modestly', () => {
    // Exactly the user's reported case: everything improved, score stayed 84.
    const before = build(54.8, 33.0, 6.92, 200);
    const after = build(52.9, 34.5, 7.67, 237);
    expect(after).toBeGreaterThan(before);
  });

  it('falls when inputs get worse', () => {
    expect(build(60, 32, 6.0, 120)).toBeLessThan(build(52, 35, 7.5, 260));
  });
});


describe('cardiovascular age components', () => {
  it('has no cliff at 50 bpm — 0.1 bpm used to be worth 20 points', () => {
    expect(Math.abs(rhrScore(49.9) - rhrScore(50.1))).toBeLessThan(1);
  });

  it('scores resting HR identically to the Longevity card', () => {
    // Same metric on two cards must not disagree about what it is worth.
    for (const bpm of [48, 52, 57, 63, 71]) {
      expect(rhrScore(bpm), `${bpm} bpm`).toBe(restingHrScore(bpm));
    }
  });

  it('has no cliff across a body-fat band edge', () => {
    // 22.0% scored 60 and 22.2% scored 40 for a 57-year-old male.
    const a = bodyFatScore(22.0, 57, 'male');
    const b = bodyFatScore(22.2, 57, 'male');
    expect(Math.abs(a - b)).toBeLessThan(2);
  });

  it('still rewards less body fat, and respects age and sex bands', () => {
    expect(bodyFatScore(14, 57, 'male')).toBeGreaterThan(bodyFatScore(26, 57, 'male'));
    expect(bodyFatScore(22, 35, 'male')).toBeLessThan(bodyFatScore(22, 57, 'male'));
  });

  it('shares its active-minutes anchors with the Longevity card', () => {
    for (const m of [80, 150, 237, 320]) {
      expect(cardioActiveScore(m), `${m} min`).toBe(activeMinutesScore(m));
    }
  });

  it('moves the cardio age when a factor genuinely improves', () => {
    const base = { age: 57, sex: 'male' as const, vo2max: 42, hrvRmssd: null,
                   weeklyActiveMinutes: 237, sleepScore14dAvg: 67 };
    const before = computeCardioAge({ ...base, restingHr: 54, bodyFatPct: 24 });
    const after  = computeCardioAge({ ...base, restingHr: 51, bodyFatPct: 22 });
    expect(after.composite).toBeGreaterThan(before.composite);
    expect(after.cardioAge).toBeLessThanOrEqual(before.cardioAge);
  });
});

describe('windowedValue — stable inputs', () => {
  // BUG: scores used a single most-recent reading, so one bad night of resting
  // HR moved the cardiovascular age. See tasks/lessons.md.
  const r = (date: string, value: number | null) => ({ date, value });
  const NOW = new Date('2026-10-25T12:00:00Z').getTime();

  it('ignores a single freak reading that a mean would chase', () => {
    // Steady 50 bpm, then one night of 62 after a bad sleep.
    const readings = [
      r('2026-10-24', 62), r('2026-10-23', 50), r('2026-10-22', 50),
      r('2026-10-21', 50), r('2026-10-20', 50),
    ];
    const w = windowedValue(readings, 14, NOW);
    expect(w.value).toBe(50);          // the outlier is ignored entirely
    expect(w.n).toBe(5);
    expect(w.stale).toBe(false);
  });

  it('tracks a real shift rather than smoothing it away', () => {
    const readings = [
      r('2026-10-24', 48), r('2026-10-23', 48), r('2026-10-22', 48),
      r('2026-10-21', 49), r('2026-10-20', 49),
    ];
    expect(windowedValue(readings, 14, NOW).value).toBe(48);
  });

  it('falls back to the newest reading when the window is empty, and says so', () => {
    // A manual weigh-in from two months ago still counts, but is labelled.
    const w = windowedValue([r('2026-08-20', 22.2)], 30, NOW);
    expect(w.value).toBe(22.2);
    expect(w.stale).toBe(true);
    expect(w.ageDays).toBeGreaterThan(60);
    expect(w.n).toBe(0);
  });

  it('returns null when there is nothing at all', () => {
    expect(windowedValue([], 14, NOW).value).toBeNull();
    expect(windowedValue([r('2026-10-24', null)], 14, NOW).value).toBeNull();
  });

  it('excludes readings outside the window', () => {
    const w = windowedValue([r('2026-10-24', 50), r('2026-01-01', 70)], 14, NOW);
    expect(w.n).toBe(1);
    expect(w.value).toBe(50);
  });
});

describe('median', () => {
  it('averages the middle pair when the count is even', () => {
    expect(median([1, 2, 3, 4])).toBe(2.5);
  });
  it('takes the middle when odd', () => {
    expect(median([5, 1, 3])).toBe(3);
  });
  it('is null for nothing', () => {
    expect(median([])).toBeNull();
  });
});

describe('windowedValue accepts the date shapes the database actually returns', () => {
  // BUG: tests used bare 'YYYY-MM-DD' while the wellness route returns full
  // ISO timestamps. Appending a time to those produced an Invalid Date, so
  // every reading counted as outside the window, the median never ran, and
  // the card read "single reading, NaNd old".
  const NOW = new Date('2026-10-31T12:00:00Z').getTime();

  it('handles a full ISO timestamp, not just a bare date', () => {
    const readings = [
      { date: '2026-10-30T00:00:00.000Z', value: 50 },
      { date: '2026-10-29T00:00:00.000Z', value: 52 },
      { date: '2026-10-28T00:00:00.000Z', value: 50 },
    ];
    const w = windowedValue(readings, 14, NOW);
    expect(w.value).toBe(50);
    expect(w.n).toBe(3);
    expect(w.stale).toBe(false);
    expect(Number.isNaN(w.ageDays as number)).toBe(false);
  });

  it('gives the same answer for both date shapes', () => {
    const bare = [{ date: '2026-10-30', value: 50 }, { date: '2026-10-29', value: 54 }];
    const stamped = bare.map(r => ({ ...r, date: `${r.date}T00:00:00.000Z` }));
    expect(windowedValue(stamped, 14, NOW)).toEqual(windowedValue(bare, 14, NOW));
  });

  it('never reports a NaN age', () => {
    for (const d of ['2026-10-30', '2026-10-30T00:00:00.000Z', '2026-10-30T23:59:59+02:00']) {
      const w = windowedValue([{ date: d, value: 50 }], 14, NOW);
      expect(Number.isNaN(w.ageDays as number), d).toBe(false);
    }
  });
});

// Regression: the longevity card called an hours-based score "Sleep Quality"
// (7.2 h → 100) while Cardio age used the Garmin sleep score (avg 64), so the
// two cards looked contradictory. The component scores duration and says so.
describe('longevity sleep component is labelled as duration', () => {
  it('scores 7.2 h as full marks, which is duration, not quality', () => {
    expect(sleepScore(7.2)).toBe(100);
  });
  it('never labels the hours score "Sleep Quality"', () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const src = require('fs').readFileSync(require('path').join(__dirname, '../components/charts/LongevityScore.tsx'), 'utf8');
    expect(src).not.toContain("'Sleep Quality'");
    expect(src).toContain("label: 'Sleep Duration'");
  });
});

// Regression: the card printed "93.60000000000001" for resting heart rate.
describe('longevity resting-HR score is shown as a whole number', () => {
  it('rounds the score after adding the trend bonus', () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const src = require('fs').readFileSync(require('path').join(__dirname, '../components/charts/LongevityScore.tsx'), 'utf8');
    expect(src).toContain('Math.round(Math.min(100, restingHrScore(avgRhr) + slopeBonus))');
  });
});
