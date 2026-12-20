import type { UserSettings } from '@/lib/settings';

/** Fields a person types, which must come back from the database as sent. */
const CHECKED = ['birthDate', 'heightCm', 'maxHR', 'thresholdHR', 'dailyStepsGoal', 'minCyclingPower', 'homeTimezone',
  'waistCm', 'paFrequency', 'paIntensity', 'paDuration'] as const;

const KEPT_WHEN_BLANK = new Set<string>(['waistCm', 'paFrequency', 'paIntensity', 'paDuration']);

/**
 * Saves settings and reads them back. Null = stored; otherwise what went wrong.
 * A save once failed silently: the browser kept its own copy, which the next deployment address did not have.
 */
export async function persistSettings(s: UserSettings, fetcher: typeof fetch = fetch): Promise<string | null> {
  try {
    const put = await fetcher('/api/settings', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(s) });
    if (!put.ok) {
      const body = await put.json().catch(() => null);
      return `Not saved: ${body?.error ?? 'server error'} (${put.status})`;
    }
    const get = await fetcher(`/api/settings?t=${Date.now()}`, { cache: 'no-store' });
    if (!get.ok) return `Saved, but could not read it back to check (${get.status})`;
    const stored = await get.json() as UserSettings;
    // A blank HUNT answer keeps the stored one (see the route), so it is not a failed save.
    const lost = CHECKED.filter(k => !(KEPT_WHEN_BLANK.has(k) && s[k] == null) && (stored[k] ?? null) !== (s[k] ?? null));
    return lost.length ? `Not stored: ${lost.join(', ')}` : null;
  } catch {
    return 'Not saved: could not reach the server';
  }
}
