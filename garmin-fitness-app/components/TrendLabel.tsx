import { describeTrend, summariseTrend } from '@/lib/trend';

/** "HRV: ↗ Increasing (+4 ms over this period)". Renders nothing when there is too little data. */
export default function TrendLabel({ label, values, unit, note }: {
  label: string;
  values: (number | null | undefined)[];
  unit?: string;
  note?: string;
}) {
  const t = summariseTrend(values);
  if (!t) return null;
  return (
    <p className="text-xs mb-1">
      <span className="text-muted-foreground">{label}: </span>
      <span className="font-medium">{describeTrend(t, unit)}</span>
      {note && <span className="text-muted-foreground/70"> · {note}</span>}
    </p>
  );
}
