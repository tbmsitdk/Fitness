'use client';
import { useMemo } from 'react';
import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { format, parseISO } from 'date-fns';
import type { WellnessRecord } from '@/types';
import { getAge, type UserSettings } from '@/lib/settings';
import { INPUT_WINDOW_DAYS, windowedValue } from '@/lib/longevity';
import { fitnessAgeLabel, huntFitnessAge, huntHistory, huntVo2peak, missingHuntInputs, type HuntInputs } from '@/lib/fitness-age';
import { waistAsOf } from '@/lib/body-comp';
import TrendLabel from '@/components/TrendLabel';

const TOOLTIP_STYLE = { background: 'hsl(240 10% 7%)', border: '1px solid hsl(240 3.7% 13%)', borderRadius: '8px', fontSize: 11 };
const AXIS = { fontSize: 10, fill: 'hsl(240 5% 64.9%)' };

export default function HuntFitnessAge({ wellness, settings, cutoff, height = 260 }: { wellness: WellnessRecord[]; settings: UserSettings; cutoff: Date; height?: number }) {
  const { latest, points } = useMemo(() => {
    const readings = wellness.map(w => ({ date: w.date, value: w.vo2max ?? null }));
    const latest = windowedValue(readings, INPUT_WINDOW_DAYS.vo2max);
    const points = huntHistory(wellness, settings, cutoff).map(p => ({ ...p, label: format(parseISO(p.date), "MMM ''yy") }));
    return { latest, points };
  }, [wellness, settings, cutoff]);

  const rhr = windowedValue(wellness.map(w => ({ date: w.date, value: w.resting_hr ?? null })), INPUT_WINDOW_DAYS.restingHr).value;
  const inputs: HuntInputs = {
    sex: settings.sex, age: getAge(settings), waistCm: waistAsOf(wellness, '9999-12-31', settings.waistCm ?? null), restingHr: rhr,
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

  const hasEstimates = points.some(p => p.questionnaire != null);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-start">
      <div className="space-y-3">
        {full}
        <div className="rounded-md border border-border p-3 space-y-1">
          <p className="text-[10px] uppercase tracking-widest text-muted-foreground">From your watch&apos;s VO₂max</p>
          <p className="text-3xl font-bold font-mono">{fitnessAgeLabel(result)}</p>
          <p className="text-xs text-muted-foreground">
            {result.bound ? '' : diff === 0 ? 'The same as your age · ' : `${Math.abs(diff)} yrs ${diff > 0 ? 'younger' : 'older'} than your ${age} · `}
            VO₂max {Math.round((latest.value as number) * 10) / 10}
            {latest.stale ? ` (last reading, ${latest.ageDays} days old)` : ' (60-day median)'}
            {garmin != null ? ` · Garmin says ${garmin}` : ''}
          </p>
        </div>
      </div>

      <div className="lg:col-span-2 space-y-2">
        {points.length >= 2 ? (
          <>
            <TrendLabel label="From watch" unit="yrs" values={points.map(p => p.watch)} />
            {hasEstimates && <TrendLabel label="All inputs" unit="yrs" values={points.map(p => p.questionnaire)} />}
            <ResponsiveContainer width="100%" height={height}>
              <LineChart data={points} margin={{ top: 4, right: 8, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(240 3.7% 13%)" vertical={false} />
                <XAxis dataKey="label" tick={AXIS} tickLine={false} axisLine={false} interval="preserveStartEnd" minTickGap={24} />
                <YAxis tick={AXIS} tickLine={false} axisLine={false} domain={['dataMin - 3', 'dataMax + 3']} />
                <Tooltip contentStyle={TOOLTIP_STYLE} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Line dataKey="actual" name="Your age" stroke="hsl(240 5% 50%)" strokeDasharray="5 3" dot={false} />
                <Line dataKey="watch" name="From watch VO₂max" stroke="#22C55E" strokeWidth={2} dot={{ r: 2 }} connectNulls />
                <Line dataKey="questionnaire" name="All inputs" stroke="#A78BFA" strokeWidth={2} dot={{ r: 2 }} connectNulls />
              </LineChart>
            </ResponsiveContainer>
          </>
        ) : (
          <p className="text-xs text-muted-foreground py-6 text-center">The graph appears once there are two months of readings.</p>
        )}
        <p className="text-[10px] text-muted-foreground/60 italic">
          Fitness age is the age at which the average healthy Norwegian {settings.sex === 'male' ? 'man' : 'woman'} has that VO₂max (HUNT, Loe et al. 2013).
          It measures aerobic fitness, not the ageing of your whole body. The all-inputs history uses your resting heart rate and age at the time,
          your waist as measured at the time (Data → Wellness; your Settings value before the first entry), and today&apos;s exercise answers. Its formula (Nes et al. 2011) comes from secondary sources.
        </p>
      </div>
    </div>
  );
}
