// Says in words which way a series is heading, for charts too noisy to read by eye.

export interface TrendSummary {
  direction: 'increasing' | 'decreasing' | 'flat';
  /** Fitted change from the first point to the last, in the series' own unit. */
  change: number;
  /** The fitted line's value at the first and last point (smooths day-to-day noise). */
  start: number;
  end: number;
}

/** A fitted change smaller than this share of the day-to-day spread is noise. */
const FLAT_BELOW = 0.2;

/** Least-squares line through the values in time order. Missing values keep their place. Null = too little data. */
export function summariseTrend(values: (number | null | undefined)[]): TrendSummary | null {
  const points = values.flatMap((y, x) => (typeof y === 'number' && Number.isFinite(y) ? [{ x, y }] : []));
  const n = points.length;
  if (n < 3) return null;
  const meanX = points.reduce((s, p) => s + p.x, 0) / n;
  const meanY = points.reduce((s, p) => s + p.y, 0) / n;
  const sxx = points.reduce((s, p) => s + (p.x - meanX) ** 2, 0);
  const sxy = points.reduce((s, p) => s + (p.x - meanX) * (p.y - meanY), 0);
  const slope = sxy / sxx;
  const change = slope * (points[n - 1].x - points[0].x);
  const start = meanY + slope * (points[0].x - meanX);
  const end = meanY + slope * (points[n - 1].x - meanX);
  const sd = Math.sqrt(points.reduce((s, p) => s + (p.y - meanY) ** 2, 0) / n);
  const flat = sd === 0 || Math.abs(change) < FLAT_BELOW * sd;
  return { direction: flat ? 'flat' : change > 0 ? 'increasing' : 'decreasing', change, start, end };
}

function fmt(v: number): string {
  const a = Math.abs(v);
  const s = a >= 10 ? Math.round(a).toLocaleString('en-US') : String(Math.round(a * 10) / 10);
  return v < 0 && Number(s) !== 0 ? `−${s}` : s;
}

export function describeTrend(t: TrendSummary, unit = ''): string {
  const u = unit ? ` ${unit}` : '';
  const range = `${fmt(t.start)} → ${fmt(t.end)}${u}`;
  if (t.direction === 'flat') return `→ Roughly flat over this period (${range})`;
  const amount = `${t.change < 0 ? '−' : '+'}${fmt(Math.abs(t.change))}${u}`;
  return `${t.direction === 'increasing' ? '↗ Increasing' : '↘ Decreasing'} (${amount} over this period, ${range})`;
}

/** Drops the week still in progress: its total is partial and would read as a fall. */
export function fullWeeks<T>(rows: T[], weekStart: (r: T) => string, now: Date = new Date()): T[] {
  return [...rows]
    .sort((a, b) => weekStart(a).localeCompare(weekStart(b)))
    .filter(r => now.getTime() - new Date(weekStart(r)).getTime() >= 7 * 86_400_000);
}

/** Mean of each value and the ones before it (up to `window` entries). Smooths a noisy daily series without looking ahead. */
export function movingAverage(values: number[], window = 7): number[] {
  return values.map((_, i) => {
    const slice = values.slice(Math.max(0, i - window + 1), i + 1);
    return slice.reduce((s, v) => s + v, 0) / slice.length;
  });
}

/** The least-squares straight line through the values, one point per value. Empty when there are fewer than 3. */
export function fittedLine(values: number[]): number[] {
  const t = summariseTrend(values);
  if (!t || values.length < 2) return [];
  const step = (t.end - t.start) / (values.length - 1);
  return values.map((_, i) => t.start + step * i);
}
