import { addDays, differenceInDays, startOfDay } from 'date-fns';
import type { AppointmentSummary, ClinicianPatientSummary, PatientData } from '../types';
import { getANCSchedule, getEffectiveStartDate } from './pregnancy';
import { formatECEn } from './ethiopian-calendar';

/**
 * Shared clinical logic for the admin and clinician portals.
 *
 * Visit dates come from the same schedule the patient app uses (LNMP or GA,
 * shifted past weekends and holidays), so staff and mothers always see the same day.
 */

export const ANC_WEEKS = [12, 20, 26, 30, 34, 36, 38, 40, 41, 42];

/** A visit whose date passed this many days ago without a status counts as overdue. */
export const OVERDUE_WINDOW_DAYS = 14;

export type VisitState = 'completed' | 'missed' | 'rescheduled' | 'today' | 'upcoming' | 'overdue' | 'past';

export interface VisitInfo {
  week: number;
  description: string;
  date: Date;
  rawDate: Date;
  isShifted: boolean;
  state: VisitState;
  record?: AppointmentSummary;
}

export interface PatientInsight {
  hasDates: boolean;
  gaWeeks: number;
  gaDays: number;
  edd: Date | null;
  isActive: boolean; // pregnancy still being followed (dated and under 43 weeks)
  visits: VisitInfo[];
  nextVisit: VisitInfo | null;
  missed: VisitInfo[];
  overdue: VisitInfo[];
  needsFollowUp: boolean;
  isHighRisk: boolean;
}

type PatientLike = Pick<
  ClinicianPatientSummary,
  'name' | 'age' | 'lnmp' | 'ga_weeks' | 'ga_days' | 'ga_known_date' | 'calculation_method' | 'risk_notes' | 'appointments'
>;

export function toPatientData(row: PatientLike): PatientData {
  const method: 'lnmp' | 'ga' = row.calculation_method === 'ga' ? 'ga' : 'lnmp';
  const hasGa = row.ga_known_date && row.ga_weeks !== null && row.ga_weeks !== undefined;
  return {
    name: row.name,
    age: row.age || '',
    lnmp: row.lnmp || undefined,
    calculationMethod: method,
    gaAtDate: hasGa
      ? { weeks: Number(row.ga_weeks), days: Number(row.ga_days || 0), date: row.ga_known_date! }
      : undefined
  };
}

export function hasPregnancyDates(row: PatientLike): boolean {
  if (row.calculation_method === 'ga') {
    return Boolean(row.ga_known_date && row.ga_weeks !== null && row.ga_weeks !== undefined) || Boolean(row.lnmp);
  }
  return Boolean(row.lnmp);
}

/** Most recent record per week (a week can be re-marked several times). */
function latestRecordByWeek(records: AppointmentSummary[] = []): Map<number, AppointmentSummary> {
  const map = new Map<number, AppointmentSummary>();
  for (const r of records) {
    const prev = map.get(r.week);
    if (!prev || r.id > prev.id) map.set(r.week, r);
  }
  return map;
}

export function getPatientInsight(row: PatientLike, now: Date = new Date()): PatientInsight {
  const today = startOfDay(now);
  const isHighRisk = Boolean(row.risk_notes && row.risk_notes.trim());
  if (!hasPregnancyDates(row)) {
    return {
      hasDates: false, gaWeeks: 0, gaDays: 0, edd: null, isActive: false,
      visits: [], nextVisit: null, missed: [], overdue: [], needsFollowUp: false, isHighRisk
    };
  }

  const patient = toPatientData(row);
  const schedule = getANCSchedule(patient);
  const start = startOfDay(getEffectiveStartDate(patient));
  const totalDays = Math.max(0, differenceInDays(today, start));
  const gaWeeks = Math.floor(totalDays / 7);
  const gaDays = totalDays % 7;
  const records = latestRecordByWeek(row.appointments);

  const visits: VisitInfo[] = schedule.map(item => {
    const record = records.get(item.week);
    const day = startOfDay(item.date);
    const diff = differenceInDays(day, today);
    let state: VisitState;
    if (record && record.status !== 'scheduled') {
      state = record.status;
    } else if (diff === 0) {
      state = 'today';
    } else if (diff > 0) {
      state = 'upcoming';
    } else if (-diff <= OVERDUE_WINDOW_DAYS) {
      state = 'overdue';
    } else {
      state = 'past';
    }
    return {
      week: item.week,
      description: item.description,
      date: item.date,
      rawDate: item.rawDate,
      isShifted: startOfDay(item.rawDate).getTime() !== day.getTime(),
      state,
      record
    };
  });

  const isActive = gaWeeks < 43;
  const missed = visits.filter(v => v.state === 'missed');
  const overdue = isActive ? visits.filter(v => v.state === 'overdue') : [];
  const nextVisit = visits.find(v => v.state === 'today' || v.state === 'upcoming') || null;

  return {
    hasDates: true,
    gaWeeks,
    gaDays,
    edd: addDays(start, 280),
    isActive,
    visits,
    nextVisit,
    missed,
    overdue,
    // A missed visit stops needing follow-up once a later visit is completed.
    needsFollowUp: isActive && (overdue.length > 0 || missed.some(m => !visits.some(v => v.week > m.week && v.state === 'completed'))),
    isHighRisk
  };
}

export function daysUntil(date: Date, now: Date = new Date()): number {
  return differenceInDays(startOfDay(date), startOfDay(now));
}

/** "Today", "Tomorrow", "In 3 days", "2 days ago". */
export function relativeDayLabel(date: Date, now: Date = new Date()): string {
  const d = daysUntil(date, now);
  if (d === 0) return 'Today';
  if (d === 1) return 'Tomorrow';
  if (d === -1) return 'Yesterday';
  if (d > 1) return `In ${d} days`;
  return `${-d} days ago`;
}

export const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/** "Fri, Tahsas 9, 2019 EC · 18 Dec 2026" */
export function formatDual(date: Date, withWeekday = false): string {
  const gc = date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  const ec = formatECEn(date);
  return `${withWeekday ? WEEKDAYS[date.getDay()] + ', ' : ''}${ec} · ${gc}`;
}

export const VISIT_STATE_LABEL: Record<VisitState, string> = {
  completed: 'Completed',
  missed: 'Missed',
  rescheduled: 'Rescheduled',
  today: 'Today',
  upcoming: 'Upcoming',
  overdue: 'Unconfirmed',
  past: 'Past'
};

export const VISIT_STATE_TONE: Record<VisitState, 'success' | 'danger' | 'info' | 'accent' | 'neutral' | 'warning'> = {
  completed: 'success',
  missed: 'danger',
  rescheduled: 'info',
  today: 'accent',
  upcoming: 'neutral',
  overdue: 'warning',
  past: 'neutral'
};

export function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .map(n => n[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
}

export function matchesSearch(term: string, ...fields: (string | undefined | null)[]): boolean {
  const q = term.trim().toLowerCase();
  if (!q) return true;
  return fields.some(f => f && f.toLowerCase().includes(q));
}

// ── Messages ──────────────────────────────────────────────────────────────────
export type MessageType = 'appointment' | 'medication' | 'warning' | 'general';

export const MESSAGE_TYPE_LABEL: Record<MessageType, string> = {
  appointment: 'Appointment',
  medication: 'Medication',
  warning: 'Warning',
  general: 'General'
};

/**
 * Message templates. The button label is English for staff, but the title and
 * message stay in Amharic because mothers read them in the Amharic patient app.
 */
export const MESSAGE_TEMPLATES: { key: string; label: string; type: MessageType; title: string; message: string }[] = [
  {
    key: 'appointment',
    label: 'Appointment reminder',
    type: 'appointment',
    title: 'የቀጠሮ ማሳሰቢያ',
    message: 'የሚቀጥለው የእርግዝና ክትትል ቀጠሮዎ ደርሷል። እባክዎ በቀጠሮዎ ቀን ወደ ጤና ተቋሙ ይምጡ።'
  },
  {
    key: 'missed',
    label: 'Missed visit',
    type: 'warning',
    title: 'ያመለጠ ቀጠሮ',
    message: 'የእርግዝና ክትትል ቀጠሮዎ አምልጦዎታል። እባክዎ በተቻለ ፍጥነት ወደ ጤና ተቋሙ ይምጡ ወይም ይደውሉልን።'
  },
  {
    key: 'iron',
    label: 'Iron / folic acid',
    type: 'medication',
    title: 'የአይረን እና ፎሊክ አሲድ ማሳሰቢያ',
    message: 'የአይረን እና ፎሊክ አሲድ እንክብልዎን በየቀኑ መውሰድዎን አይርሱ።'
  },
  {
    key: 'danger',
    label: 'Danger signs',
    type: 'warning',
    title: 'አደገኛ ምልክቶች',
    message: 'ደም መፍሰስ፣ ከፍተኛ ራስ ምታት፣ የእይታ መደብዘዝ፣ ትኩሳት ወይም የፅንስ እንቅስቃሴ መቀነስ ካጋጠመዎ ወዲያውኑ ወደ ጤና ተቋም ይሂዱ።'
  },
  {
    key: 'water',
    label: 'Drink water',
    type: 'general',
    title: 'ጤናማ ልምድ',
    message: 'በቀን ቢያንስ 8 ብርጭቆ ውሃ ይጠጡ፤ በቂ እረፍት ያድርጉ።'
  }
];

export const MISSED_REASONS = ['No transport', 'Illness', 'Forgot', 'Moved away', 'Family matter'];

/** Reasons saved before the staff portals switched to English. */
const LEGACY_MISSED_REASONS: Record<string, string> = {
  'የትራንስፖርት እጥረት': 'No transport',
  'ህመም': 'Illness',
  'ረስታለች': 'Forgot',
  'ቦታ ቀይራለች': 'Moved away',
  'የቤተሰብ ጉዳይ': 'Family matter'
};
/** Show a saved missed-visit reason in English when it is one of the old Amharic presets. */
export function missedReasonLabel(reason: string): string {
  return LEGACY_MISSED_REASONS[reason] ?? reason;
}
