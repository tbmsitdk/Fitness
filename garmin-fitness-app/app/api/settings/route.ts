import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@vercel/postgres';
import { initializeDatabase } from '@/lib/db';
import { DEFAULT_SETTINGS, UserSettings } from '@/lib/settings';

export const dynamic = 'force-dynamic';
export const fetchCache = 'force-no-store';

const ROW_ID = 'default';

/** A direct connection, not the shared pool: a save must be readable straight away. */
async function withClient<T>(run: (c: ReturnType<typeof createClient>) => Promise<T>): Promise<T> {
  const client = createClient({ connectionString: process.env.POSTGRES_URL_NON_POOLING ?? process.env.POSTGRES_URL });
  await client.connect();
  try {
    return await run(client);
  } finally {
    await client.end().catch(() => {});
  }
}

export async function GET() {
  try {
    await initializeDatabase(); // ensures all columns exist before querying
    const result = await withClient(c => c.sql`
      SELECT birth_year, birth_date, sex, height_cm, max_hr, threshold_hr, ftp_watts, daily_steps_goal, min_cycling_power, home_timezone, waist_cm, pa_frequency, pa_intensity, pa_duration
      FROM user_settings WHERE id = ${ROW_ID}
    `);
    if (result.rows.length === 0) return NextResponse.json(DEFAULT_SETTINGS);

    const r = result.rows[0];
    const settings: UserSettings = {
      birthYear:       r.birth_year        ?? DEFAULT_SETTINGS.birthYear,
      birthDate:       r.birth_date        ?? null,
      sex:             (r.sex as UserSettings['sex']) ?? DEFAULT_SETTINGS.sex,
      heightCm:        r.height_cm         != null ? Number(r.height_cm)   : null,
      maxHR:           r.max_hr            != null ? Number(r.max_hr)       : null,
      thresholdHR:     r.threshold_hr      != null ? Number(r.threshold_hr) : null,
      garminFtp:       r.ftp_watts         != null ? Number(r.ftp_watts)    : null,
      dailyStepsGoal:  r.daily_steps_goal  ?? DEFAULT_SETTINGS.dailyStepsGoal,
      minCyclingPower: r.min_cycling_power != null ? Number(r.min_cycling_power) : null,
      homeTimezone:    r.home_timezone ?? DEFAULT_SETTINGS.homeTimezone,
      waistCm:         r.waist_cm     != null ? Number(r.waist_cm)     : null,
      paFrequency:     r.pa_frequency != null ? Number(r.pa_frequency) : null,
      paIntensity:     r.pa_intensity != null ? Number(r.pa_intensity) : null,
      paDuration:      r.pa_duration  != null ? Number(r.pa_duration)  : null,
    };
    return NextResponse.json(settings);
  } catch (error) {
    console.error('GET /api/settings:', error);
    return NextResponse.json({ error: 'DB unavailable' }, { status: 503 });
  }
}

export async function PUT(request: NextRequest) {
  try {
    const s: UserSettings = await request.json();
    await initializeDatabase(); // a save must not depend on a read having migrated first
    await withClient(c => c.sql`
      INSERT INTO user_settings (id, birth_year, birth_date, sex, height_cm, max_hr, threshold_hr, ftp_watts, daily_steps_goal, min_cycling_power, home_timezone, waist_cm, pa_frequency, pa_intensity, pa_duration, updated_at)
      VALUES (
        ${ROW_ID},
        ${s.birthYear},
        ${s.birthDate ?? null},
        ${s.sex},
        ${s.heightCm ?? null},
        ${s.maxHR ?? null},
        ${s.thresholdHR ?? null},
        ${s.garminFtp ?? null},
        ${s.dailyStepsGoal},
        ${s.minCyclingPower ?? null},
        ${s.homeTimezone ?? DEFAULT_SETTINGS.homeTimezone},
        ${s.waistCm ?? null},
        ${s.paFrequency ?? null},
        ${s.paIntensity ?? null},
        ${s.paDuration ?? null},
        NOW()
      )
      ON CONFLICT (id) DO UPDATE SET
        birth_year        = EXCLUDED.birth_year,
        birth_date        = EXCLUDED.birth_date,
        sex               = EXCLUDED.sex,
        height_cm         = EXCLUDED.height_cm,
        max_hr            = EXCLUDED.max_hr,
        threshold_hr      = EXCLUDED.threshold_hr,
        ftp_watts         = COALESCE(EXCLUDED.ftp_watts, user_settings.ftp_watts),
        daily_steps_goal  = EXCLUDED.daily_steps_goal,
        min_cycling_power = EXCLUDED.min_cycling_power,
        home_timezone     = EXCLUDED.home_timezone,
        waist_cm          = COALESCE(EXCLUDED.waist_cm, user_settings.waist_cm),
        pa_frequency      = COALESCE(EXCLUDED.pa_frequency, user_settings.pa_frequency),
        pa_intensity      = COALESCE(EXCLUDED.pa_intensity, user_settings.pa_intensity),
        pa_duration       = COALESCE(EXCLUDED.pa_duration, user_settings.pa_duration),
        updated_at        = NOW()
    `);
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('PUT /api/settings:', error);
    return NextResponse.json({ error: 'Failed to save settings' }, { status: 500 });
  }
}
