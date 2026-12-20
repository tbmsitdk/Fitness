import { describe, it, expect } from 'vitest';
import { persistSettings } from '@/lib/settings-save';
import { DEFAULT_SETTINGS } from '@/lib/settings';

const mine = { ...DEFAULT_SETTINGS, waistCm: 97 };
const reply = (put: number, stored: object) => (async (_u: unknown, init?: RequestInit) =>
  init?.method === 'PUT'
    ? new Response(JSON.stringify({ error: 'Failed to save settings' }), { status: put })
    : new Response(JSON.stringify(stored))) as typeof fetch;

// Regression: "Saved" was shown although the database never received the waist.
describe('persistSettings', () => {
  it('reports a rejected save', async () => {
    expect(await persistSettings(mine, reply(500, mine))).toBe('Not saved: Failed to save settings (500)');
  });
  it('reports a value that did not stick', async () => {
    expect(await persistSettings(mine, reply(200, { ...mine, waistCm: null }))).toBe('Not stored: waistCm');
  });
  it('is silent only when the values read back', async () => {
    expect(await persistSettings(mine, reply(200, mine))).toBeNull();
  });
});
