'use client';
import { useMemo } from 'react';
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { format, parseISO } from 'date-fns';
import type { WellnessRecord } from '@/types';
import { getAge, getAgeAsOf, type UserSettings } from '@/lib/settings';
import { INPUT_WINDOW_DAYS, windowedValue } from '@/lib/longevity';
import { fitnessAgeLabel, huntFitnessAge, huntVo2peak, missingHuntInputs, type HuntInputs } from '@/lib/fitness-age';
import TrendLabel from '@/components/TrendLabel';

const TOOLTIP_STYLE = { background: 'hsl(240 10% 7%)', border: '1px solid hsl(240 3.7% 13%)', borderRadius: '8px', fontSize: 11 };
const AXIS = { fontSize: 10, fill: 'hsl(240 5% 64.9%)' };

export default function HuntFitnessAge({ wellness, settings, cutoff }: { wellness: WellnessRecord[]; settings: UserSettings; cutoff: Date }) {
  const { latest, points } = useMemo(() => {
    const readings = wellness.map(w => ({ date: w.date, value: w.vo2max ?? null }));
    const latest = windowedValue(readings, INPUT_WINDOW_DAYS.vo2max);
    // One point per month: the median VO2max in the window ending at that month's last reading.
    const lastOfMonth = new Map<string, string>();
    for (const r of readings) {
      const d = r.date.slice(0, 10);
      if (r.value != null && d > (lastOfMonth.get(d.slice(0, 7)) ?? '')) lastOfMonth.set(d.slice(0, 7), d);
    }
    const points = [...lastOfMonth.values()].sort().filter(d => new Date(d) >= cutoff).flatMap(d => {
      const at = new Date(`${d}T23:59:59`);
      const upTo = readings.filter(r => r.date.slice(0, 10) <= d);
      const v = windowedValue(upTo, INPUT_WINDOW_DAYS.vo2max, at.getTime()).value;
      const f = v == null ? null : huntFitnessAge(v, settings.sex);
      return f ? [{ label: format(parseISO(d), "MMM ''yy"), fitness: f.age, actual: getAgeAsOf(settings, at) }] : [];
    });
    return { latest, points };
  }, [wellness, settings, cutoff]);

  const rhr = windowedValue(wellness.map(w => ({ date: w.date, value: w.resting_hr ?? null })), INPUT_WINDOW_DAYS.restingHr).value;
  const inputs: HuntInputs = {
    sex: settings.sex, age: getAge(settings), waistCm: settings.waistCm ?? null, restingHr: rhr,
    paFrequency: settings.paFrequency ?? null, paIntensity: settings.paIntensity ?? null, paDuration: settings.paDuration ?? null,
  };
  const est = huntVo2peak(inputs);
  const estAge = est ? huntFitnessAge(est.vo2, settings.sex) : null;
  const low = est ? huntFitnessAge(est.vo2 + est.see, settings.sex) : null;
  const high = est ? huntFitnessAge(est.vo2 - est.see, settings.sex) : null;

  const full = (
    <div className="rounded-md border border-border p-3 space-y-1">
      <p className="text-[10px] uppercase tracking-widest text-muted-foreground">All inputs: age, waist, resting heart rate, activity</p>
      {est && estAge && low && high ? (
        <>
          <p className="text-3xl font-bold font-mono">{fitnessAgeLabel(estAge)}</p>
          <p className="text-xs text-muted-foreground">
            Estimated VO₂max {est.vo2} · waist {inputs.waistCm} cm · resting HR {Math.round(rhr as number)} · likely range {fitnessAgeLabel(low)} to {fitnessAgeLabel(high)}
          </p>
        </>
      ) : (
        <p className="text-xs text-muted-foreground">
          {missingHuntInputs(inputs).length ? `Still needed: ${missingHuntInputs(inputs).join(', ')}. Add them under Settings → Fitness Age (HUNT).` : 'Check the waist and resting heart rate values: they are outside the usable range.'}
        </p>
      )}
    </div>
  );

  const result = latest.value == null ? null : huntFitnessAge(latest.value, settings.sex);
  if (!result) return <div className="space-y-3">{full}<p className="text-xs text-muted-foreground text-center">No VO₂max readings yet. They arrive with a Garmin sync.</p></div>;

  const age = getAge(settings);
  const garmin = [...wellness].filter(w => w.fitness_age != null).sort((a, b) => a.date.localeCompare(b.date)).at(-1)?.fitness_age;
  const diff = age - result.age;

  return (
    <div className="space-y-3">
      {full}
      <p className="text-[10px] uppercase tracking-widest text-muted-foreground">From your watch&apos;s VO₂max</p>
      <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
        <p className="text-3xl font-bold font-mono">{fitnessAgeLabel(result)}</p>
        <p className="text-xs text-muted-foreground">
          {result.bound ? '' : diff === 0 ? 'the same as your age · ' : `${Math.abs(diff)} yrs ${diff > 0 ? 'younger' : 'older'} than your ${age} · `}
          VO₂max {Math.round((latest.value as number) * 10) / 10}
          {latest.stale ? ` (last reading, ${latest.ageDays} days old)` : ' (60-day median)'}
          {garmin != null ? ` · Garmin says ${garmin}` : ''}
        </p>
      </div>
      {points.length >= 2 && (
        <>
          <TrendLabel label="Fitness age" unit="yrs" values={points.map(p => p.fitness)} />
          <ResponsiveContainer width="100%" height={180}>
            <LineChart data={points} margin={{ top: 4, right: 4, left: -20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(240 3.7% 13%)" vertical={false} />
              <XAxis dataKey="label" tick={AXIS} tickLine={false} axisLine={false} interval="preserveStartEnd" minTickGap={24} />
              <YAxis tick={AXIS} tickLine={false} axisLine={false} domain={['dataMin - 3', 'dataMax + 3']} />
              <Tooltip contentStyle={TOOLTIP_STYLE} />
              <Line dataKey="actual" name="Your age" stroke="hsl(240 5% 50%)" strokeDasharray="5 3" dot={false} />
              <Line dataKey="fitness" name="Fitness age" stroke="#22C55E" strokeWidth={2} dot={{ r: 2 }} />
            </LineChart>
          </ResponsiveContainer>
        </>
      )}
      <p className="text-[10px] text-muted-foreground/60 italic">
        The age at which the average healthy Norwegian {settings.sex === 'male' ? 'man' : 'woman'} has your VO₂max (HUNT study, Loe et al. 2013).
        It measures aerobic fitness, not the ageing of your whole body, and watch VO₂max is an estimate: a few points can move it several years. The all-inputs figure uses the HUNT questionnaire formula (Nes et al. 2011), taken from
        secondary sources; how activity answers are scored differs between them.
      </p>
    </div>
  );
}
