'use client';
import { useState, useEffect } from 'react';
import { UserSettings, saveSettings, getAge, getMaxHR, getThresholdHR } from '@/lib/settings';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { CheckCircle2, Info } from 'lucide-react';
import FtpTracker from '@/components/FtpTracker';
import { persistSettings } from '@/lib/settings-save';
import { HOME_TIMEZONES, utcOffsetOn } from '@/lib/travel';
import { FtpEntry } from '@/types';

interface Props {
  settings: UserSettings;
  onSave: (s: UserSettings) => void;
  measuredMaxHR?: number;
  ftpEntries: FtpEntry[];
  onFtpEntriesChange: (entries: FtpEntry[]) => void;
}

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center gap-1.5">
        <label className="text-xs font-medium text-foreground">{label}</label>
        {hint && (
          <span className="group relative">
            <Info className="w-3 h-3 text-muted-foreground cursor-help" />
            <span className="absolute left-5 top-0 z-10 hidden group-hover:block w-52 text-[10px] bg-popover border border-border rounded px-2 py-1.5 text-muted-foreground shadow-md">
              {hint}
            </span>
          </span>
        )}
      </div>
      {children}
    </div>
  );
}

function NumericInput({ value, onChange, placeholder, min, max, step = 1 }: {
  value: number | null; onChange: (v: number | null) => void;
  placeholder?: string; min?: number; max?: number; step?: number;
}) {
  return (
    <input
      type="number"
      value={value ?? ''}
      onChange={e => onChange(e.target.value === '' ? null : Number(e.target.value))}
      placeholder={placeholder}
      min={min} max={max} step={step}
      className="w-full rounded-md border border-border bg-secondary px-3 py-1.5 text-sm focus:outline-none focus:ring-1 focus:ring-ring"
    />
  );
}

export default function Settings({ settings, onSave, measuredMaxHR, ftpEntries, onFtpEntriesChange }: Props) {
  const [form, setForm] = useState<UserSettings>({ ...settings });
  const [saved, setSaved] = useState(false);
  const [isDirty, setIsDirty] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  // Sync form when async DB fetch completes, but not if user has unsaved edits
  useEffect(() => {
    if (!isDirty) {
      // Auto-fill maxHR from measured data if not manually set
      const merged = { ...settings };
      if (!merged.maxHR && measuredMaxHR) merged.maxHR = measuredMaxHR;
      setForm(merged);
    }
  }, [settings, measuredMaxHR]); // eslint-disable-line react-hooks/exhaustive-deps

  function update<K extends keyof UserSettings>(key: K, val: UserSettings[K]) {
    setForm(prev => ({ ...prev, [key]: val }));
    setIsDirty(true);
    setSaved(false);
  }

  async function handleSave() {
    // Persist to DB (durable across deployments & devices) + localStorage (instant on next load)
    saveSettings(form);
    onSave(form);
    setSaveError(null);
    const problem = await persistSettings(form);
    setSaveError(problem);
    if (problem) return; // stays dirty, so what was typed is not overwritten
    setIsDirty(false);
    setSaved(true);
    setTimeout(() => setSaved(false), 3000);
  }

  const age   = getAge(form);
  const maxHR = getMaxHR(form);
  const thrHR = getThresholdHR(form);

  return (
    <div className="max-w-lg mx-auto space-y-4">
      <div>
        <h2 className="text-base font-semibold">Personal Settings</h2>
        <p className="text-xs text-muted-foreground mt-0.5">
          Used to personalise benchmarks, training zones, and AI coaching analysis.
        </p>
      </div>

      {/* Demographics */}
      <Card>
        <CardHeader className="pb-2"><CardTitle>Demographics</CardTitle></CardHeader>
        <CardContent className="grid grid-cols-2 gap-4">
          <Field label="Date of birth" hint="Used to calculate your exact age for peer benchmarks and HR zone calculations.">
            <input
              type="date"
              value={form.birthDate ?? `${form.birthYear}-01-01`}
              max={`${new Date().getFullYear() - 10}-12-31`}
              min="1930-01-01"
              onChange={e => {
                const val = e.target.value;
                update('birthDate', val || null);
                if (val) update('birthYear', new Date(val).getFullYear());
              }}
              className="w-full rounded-md border border-border bg-secondary px-3 py-1.5 text-sm focus:outline-none focus:ring-1 focus:ring-ring"
            />
          </Field>
          <Field label="Sex" hint="Affects VO₂max norms and some heart rate benchmarks.">
            <select
              value={form.sex}
              onChange={e => update('sex', e.target.value as 'male' | 'female')}
              className="w-full rounded-md border border-border bg-secondary px-3 py-1.5 text-sm focus:outline-none focus:ring-1 focus:ring-ring"
            >
              <option value="male">Male</option>
              <option value="female">Female</option>
            </select>
          </Field>
          <Field label="Height (cm)" hint="Used to calculate BMI from Garmin weight data.">
            <NumericInput value={form.heightCm} onChange={v => update('heightCm', v)} placeholder="e.g. 178" min={120} max={230} />
          </Field>
        </CardContent>
      </Card>


      {/* HUNT fitness model */}
      <Card>
        <CardHeader className="pb-2"><CardTitle>Fitness Age (HUNT)</CardTitle></CardHeader>
        <CardContent className="grid grid-cols-2 gap-4">
          <Field label="Waist (cm)" hint="Used until you log waist measurements under Data → Wellness, which then track it over time.">
            <NumericInput value={form.waistCm} onChange={v => update('waistCm', v)} placeholder="e.g. 90" min={50} max={200} step={0.5} />
          </Field>
          {([
            ['paFrequency', 'How often do you exercise?', [[0, 'Less than once a week'], [1, 'Once a week'], [2, '2–3 times a week'], [3, 'Almost every day']]],
            ['paIntensity', 'How hard, usually?', [[0, 'Easy, no sweat or heavy breathing'], [5, 'Heavy breathing and sweating'], [10, 'Near exhaustion']]],
            ['paDuration', 'How long per session?', [[1, 'Under 30 minutes'], [1.5, '30 minutes or more']]],
          ] as const).map(([key, label, options]) => (
            <Field key={key} label={label}>
              <select
                value={form[key] ?? ''}
                onChange={e => update(key, e.target.value === '' ? null : Number(e.target.value))}
                className="w-full rounded-md border border-border bg-secondary px-3 py-1.5 text-sm focus:outline-none focus:ring-1 focus:ring-ring"
              >
                <option value="">Not answered</option>
                {options.map(([v, text]) => <option key={v} value={v}>{text}</option>)}
              </select>
            </Field>
          ))}
        </CardContent>
      </Card>

      {/* Heart rate zones */}
      <Card>
        <CardHeader className="pb-2"><CardTitle>Heart Rate Zones</CardTitle></CardHeader>
        <CardContent className="grid grid-cols-2 gap-4">
          <Field label="Max HR (bpm)" hint="Auto-filled from the average of your 3 highest recorded heart rates in the last year. Override if needed.">
            <NumericInput value={form.maxHR} onChange={v => update('maxHR', v)} placeholder={`Auto: ${maxHR} bpm`} min={120} max={220} />
            {measuredMaxHR != null && (
              <p className="text-[10px] text-muted-foreground mt-1">
                Measured: avg of top 3 peaks = {measuredMaxHR} bpm (last 12 months)
              </p>
            )}
          </Field>
          <Field label="Threshold HR (bpm)" hint="The heart rate you can sustain for ~1 hour (FTP/LT2). Leave blank to use 85% of max HR.">
            <NumericInput value={form.thresholdHR} onChange={v => update('thresholdHR', v)} placeholder={`Auto: ${thrHR} bpm`} min={100} max={210} />
          </Field>
        </CardContent>
      </Card>

      {/* Cycling */}
      <Card>
        <CardHeader className="pb-2"><CardTitle>Cycling</CardTitle></CardHeader>
        <CardContent>
          <Field label="Minimum power for KPIs (W)" hint="Rides averaging below this power are treated as recovery rides and excluded from power curve, efficiency factor, power zones, FTP progression, and power-based personal bests. They still count toward weekly volume, cadence, and training load. Leave blank to include all rides.">
            <NumericInput value={form.minCyclingPower} onChange={v => update('minCyclingPower', v)} placeholder="e.g. 100" min={0} max={500} step={5} />
          </Field>
        </CardContent>
      </Card>

      {/* Home base */}
      <Card>
        <CardHeader className="pb-2"><CardTitle>Home Base</CardTitle></CardHeader>
        <CardContent>
          <Field label="Home timezone"
            hint="Where you are when you are not travelling. Every trip you log defaults its home side to this, and the jet-lag analysis measures shifts relative to it. Stored as a zone rather than a fixed offset, so summer time is handled automatically.">
            <select
              value={form.homeTimezone ?? 'Europe/Copenhagen'}
              onChange={e => update('homeTimezone', e.target.value)}
              className="w-full rounded border border-border bg-secondary px-2 py-1.5 text-xs focus:outline-none focus:ring-1 focus:ring-ring"
            >
              {HOME_TIMEZONES.map(t => {
                const off = utcOffsetOn(t.zone, new Date().toISOString().slice(0, 10));
                return (
                  <option key={t.zone} value={t.zone}>
                    {t.label}{off != null ? ` · currently UTC${off >= 0 ? '+' : ''}${off}` : ''}
                  </option>
                );
              })}
            </select>
          </Field>
        </CardContent>
      </Card>

      {/* Goals */}
      <Card>
        <CardHeader className="pb-2"><CardTitle>Daily Goals</CardTitle></CardHeader>
        <CardContent>
          <Field label="Daily steps goal" hint="Shown as the green target line on the steps chart.">
            <NumericInput value={form.dailyStepsGoal} onChange={v => update('dailyStepsGoal', v ?? 10000)} placeholder="10000" min={1000} max={30000} step={500} />
          </Field>
        </CardContent>
      </Card>

      {/* Computed summary */}
      <Card className="bg-secondary/40">
        <CardHeader className="pb-2"><CardTitle>Computed Values</CardTitle></CardHeader>
        <CardContent className="grid grid-cols-2 gap-x-6 gap-y-2 text-xs">
          <div className="flex justify-between"><span className="text-muted-foreground">Age</span><span className="font-mono font-medium">{age} yrs</span></div>
          <div className="flex justify-between"><span className="text-muted-foreground">Max HR</span><span className="font-mono font-medium">{maxHR} bpm</span></div>
          <div className="flex justify-between"><span className="text-muted-foreground">Threshold HR</span><span className="font-mono font-medium">{thrHR} bpm</span></div>
          <div className="flex justify-between col-span-2">
            <span className="text-muted-foreground">Zone 2 HR range</span>
            <span className="font-mono font-medium">{Math.round(maxHR * 0.60)}–{Math.round(maxHR * 0.70)} bpm</span>
          </div>
        </CardContent>
      </Card>

      <div className="flex items-center gap-3">
        <Button onClick={handleSave} className="min-w-24">
          {saved ? <><CheckCircle2 className="w-3.5 h-3.5 mr-1.5" />Saved</> : 'Save settings'}
        </Button>
        {saved && <span className="text-xs text-green-400">Settings saved. Charts and AI coaching will use your updated profile.</span>}
        {saveError && <span className="text-xs text-red-400">{saveError}</span>}
      </div>

      {/* Zwift FTP log */}
      <div>
        <h2 className="text-base font-semibold">Zwift FTP Log</h2>
        <p className="text-xs text-muted-foreground mt-0.5 mb-3">
          Manually record FTP test results to track your power progress over time.
        </p>
        <Card>
          <CardContent className="pt-4">
            <FtpTracker entries={ftpEntries} onEntriesChange={onFtpEntriesChange} />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
