// Says in words which way a series is heading, for charts too noisy to read by eye.

export interface TrendSummary {
  direction: 'increasing' | 'decreasing' | 'flat';
  /** Fitted change from the first point to the last, in the series' own unit. */
  change: number;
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
  const change = (sxy / sxx) * (points[n - 1].x - points[0].x);
  const sd = Math.sqrt(points.reduce((s, p) => s + (p.y - meanY) ** 2, 0) / n);
  const flat = sd === 0 || Math.abs(change) < FLAT_BELOW * sd;
  return { direction: flat ? 'flat' : change > 0 ? 'increasing' : 'decreasing', change };
}

export function describeTrend(t: TrendSummary, unit = ''): string {
  const size = Math.abs(t.change);
  const shown = size >= 10 ? Math.round(size).toLocaleString('en-US') : String(Math.round(size * 10) / 10);
  const amount = `${t.change < 0 ? '−' : '+'}${shown}${unit ? ` ${unit}` : ''}`;
  if (t.direction === 'flat') return '→ Roughly flat over this period';
  return `${t.direction === 'increasing' ? '↗ Increasing' : '↘ Decreasing'} (${amount} over this period)`;
}

/** Drops the week still in progress: its total is partial and would read as a fall. */
export function fullWeeks<T>(rows: T[], weekStart: (r: T) => string, now: Date = new Date()): T[] {
  return [...rows]
    .sort((a, b) => weekStart(a).localeCompare(weekStart(b)))
    .filter(r => now.getTime() - new Date(weekStart(r)).getTime() >= 7 * 86_400_000);
}
