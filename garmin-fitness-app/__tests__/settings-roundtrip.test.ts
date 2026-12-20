// Saves settings through the real route and migrations on an in-process Postgres.
import { describe, it, expect, vi } from 'vitest';
import { PGlite } from '@electric-sql/pglite';
import { DEFAULT_SETTINGS } from '@/lib/settings';

const db = new PGlite();
const sql = async (s: TemplateStringsArray, ...v: unknown[]) => {
  const r = await db.query(s.reduce((q, part, i) => q + '$' + i + part), v as never[]);
  return { rows: r.rows, rowCount: r.rows.length };
};
vi.mock('@vercel/postgres', () => ({ sql, db: {}, createClient: () => ({ sql, connect: async () => {}, end: async () => {} }) }));

describe('settings round trip', () => {
  it('returns the waist and exercise answers that were saved', async () => {
    const { GET, PUT } = await import('@/app/api/settings/route');
    await GET(); // creates and migrates the table
    const saved = {
      ...DEFAULT_SETTINGS, birthDate: '1969-06-01', birthYear: 1969, heightCm: 180, maxHR: 172,
      waistCm: 97, paFrequency: 2, paIntensity: 5, paDuration: 1.5,
    };
    const res = await PUT(new Request('http://x/api/settings', { method: 'PUT', body: JSON.stringify(saved) }) as never);
    expect(await res.json()).toEqual({ ok: true });
    expect(await (await GET()).json()).toEqual(saved);

    // A tab that never loaded the answers saves blanks: they must not erase what is stored.
    await PUT(new Request('http://x/api/settings', { method: 'PUT', body: JSON.stringify({ ...saved, heightCm: 181, waistCm: null, paFrequency: null, paIntensity: null, paDuration: null }) }) as never);
    expect(await (await GET()).json()).toEqual({ ...saved, heightCm: 181 });
  });
});
