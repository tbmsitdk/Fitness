export interface Activity {
  id: number;
  garmin_id: string;
  activity_type: string;
  date: string;
  title: string;
  distance_km: number;
  duration_seconds: number;
  calories: number;
  avg_hr: number | null;
  max_hr: number | null;
  training_effect: number | null;
  avg_cadence: number | null;
  avg_speed_kmh: number | null;
  tss: number | null;
  avg_power: number | null;
  max_power: number | null;
  elevation_gain: number | null;
  normalized_power: number | null;
  ftp: number | null;
}

export interface WellnessRecord {
  id: number;
  date: string;
  steps: number | null;
  resting_hr: number | null;
  hrv_rmssd: number | null;
  sleep_hours: number | null;
  sleep_score: number | null;
  // Body composition (Garmin smart scale)
  body_fat_pct: number | null;
  muscle_mass_kg: number | null;
  bone_mass_kg: number | null;
  body_water_pct: number | null;
  visceral_fat: number | null;
  /** Which scale produced this row's body composition: garmin | garmin_converted | scanfit */
  body_comp_source?: string | null;
  metabolic_age: number | null;
  /** Waist at navel height in cm, measured by hand. */
  waist_cm?: number | null;
  stress_score: number | null;
  body_battery: number | null;
  weight_kg: number | null;
  vo2max: number | null;
  fitness_age: number | null;
  // Apple Health mobility / gait (iPhone motion sensors)
  flights_climbed: number | null;
  respiratory_rate: number | null;        // breaths/min — nightly avg from Apple Watch
  walking_asymmetry_pct: number | null;   // % — higher = more asymmetric gait
  walking_speed: number | null;           // km/h — daily avg
  walking_double_support_pct: number | null; // % time both feet on ground (balance)
  oxygen_saturation: number | null;       // SpO2 %
  mindful_minutes: number | null;         // meditation/mindfulness minutes
  // Energy burned that day, from the watch: total = resting + active (kcal).
  kcal_burned?: number | null;
  active_kcal?: number | null;
  resting_kcal?: number | null;
  /** When the burn figures were last synced. A day synced before it ended is partial. */
  kcal_synced_at?: string | null;
  // Which source the step count came from (Apple Health import only); see lib/step-sources.ts.
  steps_source?: 'garmin' | 'apple' | null;
  steps_fill?: number | null;
  steps_fill_ref?: number | null;
}

export interface WeeklyVolume {
  week: string;
  running_km: number;
  cycling_km: number;
  walking_km: number;
  running_hours: number;
  cycling_hours: number;
  walking_hours: number;
  total_tss: number;
}

export interface TrainingLoad {
  date: string;
  ctl: number;
  atl: number;
  tsb: number;
  daily_tss: number;
}

export interface HRZoneData {
  zone: string;
  minutes: number;
  percentage: number;
}

export interface PersonalBest {
  label: string;
  value: string;
  date: string;
  activity_type: string;
}

export interface ChatFile {
  name: string;
  mediaType: string; // e.g. 'image/jpeg', 'application/pdf'
  data: string;      // base64
}

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
  files?: ChatFile[];  // optional attachments (images or PDFs)
  /** Summary of the model's reasoning for an assistant reply. Display only — never sent back. */
  reasoning?: string;
}

export interface AISummary {
  summary: string;
  recommendations: string[];
  injury_risks: string[];
  longevity_insights: string[];
  generated_at: string;
  cached?: boolean;
  /** Summary of the reasoning behind the report, when the model returned one. */
  reasoning?: string;
  /** The model that actually produced it (differs from the requested one after a fallback). */
  model?: string;
}

export interface ParsedGarminData {
  activities: Omit<Activity, 'id'>[];
  wellness: Omit<WellnessRecord, 'id'>[];
}

export type SportType = 'running' | 'cycling' | 'walking' | 'other';

export interface WeeklyReport {
  week_start: string;
  headline: string;
  volume_summary: string;
  key_insight: string;
  recommendation: string;
  recovery_status: 'good' | 'moderate' | 'poor';
  generated_at: string;
}

export interface TrainingSession {
  day: string;
  type: string;
  duration_min: number;
  description: string;
  tss_estimate: number;
}

export interface TrainingPlan {
  goal: string;
  ftp_input: number;
  weeks: Array<{
    week: number;
    theme: string;
    tss_target: number;
    sessions: TrainingSession[];
  }>;
  key_principles: string[];
}

export interface ConsistencyData {
  month: string;
  active_days: number;
  total_days: number;
  running_days: number;
  cycling_days: number;
  walking_days: number;
}

export interface FtpEntry {
  id: number;
  date: string;
  ftp_watts: number;
  note: string | null;
  created_at: string;
}
