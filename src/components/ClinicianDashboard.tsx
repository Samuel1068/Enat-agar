import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle, Baby, CalendarCheck2, CalendarClock, CalendarDays, CheckCircle2, ChevronRight, Download, HeartPulse,
  Link2, Mail, MessageSquare, Phone, Send, Sun, UserCog, UserPlus, Users
} from 'lucide-react';
import { startOfDay } from 'date-fns';
import { api } from '../api';
import type { ClinicianPatientSummary, CustomHoliday, SentReminder, User } from '../types';
import { formatECEn, getCustomHolidays, setCustomHolidays } from '../lib/ethiopian-calendar';
import {
  MESSAGE_TEMPLATES, MESSAGE_TYPE_LABEL, MessageType, PatientInsight, VisitInfo, WEEKDAYS, daysUntil, formatDual,
  getPatientInsight, matchesSearch, relativeDayLabel,
  missedReasonLabel
} from '../lib/staff';
import { downloadCsv, dateStamp } from '../lib/export';
import { cn } from '../lib/utils';
import { StaffRoot, StaffShell, StaffTab } from './staff/StaffShell';
import {
  Alert, Avatar, Badge, Button, Card, CardHeader, EmptyState, Field, FilterChips, LoadingBlock, SearchInput,
  Segmented, Sheet, StatCard, useInputClass, useStaffTheme, useToast
} from './staff/ui';
import { PatientForm } from './staff/PatientForm';
import { PatientDetail } from './staff/PatientDetail';
import { HolidaySettings } from './staff/HolidaySettings';
import { AccountSettings } from './staff/AccountSettings';
import { VisitActions, VisitStateBadge } from './staff/visits';

type ClinicianTab = 'today' | 'patients' | 'appointments' | 'messages';
type View = ClinicianTab | 'settings';
type PatientFilter = 'all' | 'followup' | 'risk' | 'week' | 'term' | 'nodates';

interface ClinicianDashboardProps {
  currentUser: User;
  onLogout: () => void;
  onUserUpdated: (u: User) => void;
}

interface Entry {
  row: ClinicianPatientSummary;
  insight: PatientInsight;
}

export const ClinicianDashboard: React.FC<ClinicianDashboardProps> = (props) => (
  <StaffRoot role="clinician">
    <ClinicianPortal {...props} />
  </StaffRoot>
);

function ClinicianPortal({ currentUser, onLogout, onUserUpdated }: ClinicianDashboardProps) {
  const [view, setView] = useState<View>('today');
  const [patients, setPatients] = useState<ClinicianPatientSummary[]>([]);
  const [sent, setSent] = useState<SentReminder[]>([]);
  const [holidays, setHolidays] = useState<CustomHoliday[]>(() => getCustomHolidays());
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [openPatientId, setOpenPatientId] = useState<number | null>(null);
  const [showAdd, setShowAdd] = useState(false);
  const [patientFilter, setPatientFilter] = useState<PatientFilter>('all');
  const [messageAudience, setMessageAudience] = useState<{ ids: number[]; template?: string } | null>(null);

  const load = useCallback(async (initial = false) => {
    initial ? setLoading(true) : setRefreshing(true);
    setLoadError(null);
    try {
      const [p, r, h] = await Promise.all([
        api.getClinicianPatients(),
        api.getSentReminders().catch(() => ({ reminders: [] as SentReminder[] })),
        api.getHolidays().catch(() => ({ holidays: getCustomHolidays() }))
      ]);
      setPatients(p.patients || []);
      setSent(r.reminders || []);
      setCustomHolidays(h.holidays || []);
      setHolidays(h.holidays || []);
    } catch (err: any) {
      setLoadError(err.message || 'Could not load data');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => { load(true); }, [load]);

  const entries: Entry[] = useMemo(
    () => patients.map(row => ({ row, insight: getPatientInsight(row) })),
    [patients, holidays]
  );

  const counts = useMemo(() => {
    const active = entries.filter(e => e.insight.isActive);
    return {
      active: active.length,
      today: entries.filter(e => e.insight.visits.some(v => v.state === 'today')).length,
      week: entries.filter(e => e.insight.nextVisit && daysUntil(e.insight.nextVisit.date) <= 7).length,
      followup: entries.filter(e => e.insight.needsFollowUp).length,
      risk: active.filter(e => e.insight.isHighRisk).length,
      term: active.filter(e => e.insight.gaWeeks >= 36).length,
      nodates: entries.filter(e => !e.insight.hasDates).length
    };
  }, [entries]);

  const tabs: StaffTab<ClinicianTab>[] = [
    { id: 'today', label: 'Today', icon: Sun, badge: counts.today },
    { id: 'patients', label: 'Patients', icon: Users },
    { id: 'appointments', label: 'Appointments', icon: CalendarDays, badge: counts.followup },
    { id: 'messages', label: 'Messages', icon: MessageSquare }
  ];

  const titles: Record<View, [string, string]> = {
    today: ['Today', formatDual(new Date(), true)],
    patients: ['My patients', `${patients.length} mothers${currentUser.facility_name ? ` · ${currentUser.facility_name}` : ''}`],
    appointments: ['Appointments', 'Upcoming, missed and completed visits'],
    messages: ['Messages', 'Send reminders to patients'],
    settings: ['Settings', 'My account and holidays']
  };

  const exportPatients = () => downloadCsv<Entry>(`my-patients-${dateStamp()}.csv`, entries, [
    { header: 'Name', value: e => e.row.name },
    { header: 'Phone', value: e => e.row.phone },
    { header: 'MRN', value: e => e.row.id_number },
    { header: 'Age', value: e => e.row.age },
    { header: 'GA (weeks)', value: e => (e.insight.hasDates ? `${e.insight.gaWeeks}+${e.insight.gaDays}` : '') },
    { header: 'EDD (GC)', value: e => (e.insight.edd ? dateStamp(e.insight.edd) : '') },
    { header: 'Next visit (GC)', value: e => (e.insight.nextVisit ? dateStamp(e.insight.nextVisit.date) : '') },
    { header: 'Next visit (EC)', value: e => (e.insight.nextVisit ? formatECEn(e.insight.nextVisit.date) : '') },
    { header: 'Missed visits', value: e => e.insight.missed.length },
    { header: 'Risk notes', value: e => e.row.risk_notes },
    { header: 'Emergency contact', value: e => e.row.emergency_contact }
  ]);

  const headerActions = view === 'patients' ? (
    <>
      <Button variant="secondary" size="sm" icon={Download} onClick={exportPatients}>CSV</Button>
      <Button size="sm" icon={UserPlus} onClick={() => setShowAdd(true)}>Add patient</Button>
    </>
  ) : undefined;

  const messagePatients = (ids: number[], template?: string) => {
    setMessageAudience({ ids, template });
    setView('messages');
  };

  return (
    <StaffShell
      role="clinician"
      user={currentUser}
      tabs={tabs}
      active={view}
      onNavigate={setView}
      title={titles[view][0]}
      subtitle={titles[view][1]}
      actions={headerActions}
      onRefresh={() => load()}
      refreshing={refreshing}
      onLogout={onLogout}
    >
      {loadError && <div className="mb-4"><Alert tone="danger">{loadError}</Alert></div>}
      {loading ? (
        <LoadingBlock />
      ) : (
        <>
          {view === 'today' && (
            <TodayView
              user={currentUser}
              entries={entries}
              counts={counts}
              onOpenPatient={setOpenPatientId}
              onChanged={() => load()}
              onAddPatient={() => setShowAdd(true)}
              onGoto={setView}
              onFilterPatients={(f) => { setPatientFilter(f); setView('patients'); }}
              onMessage={messagePatients}
            />
          )}
          {view === 'patients' && (
            <PatientsView
              entries={entries}
              counts={counts}
              filter={patientFilter}
              onFilterChange={setPatientFilter}
              onOpen={setOpenPatientId}
              onAdd={() => setShowAdd(true)}
            />
          )}
          {view === 'appointments' && <AppointmentsView entries={entries} onOpenPatient={setOpenPatientId} onChanged={() => load()} />}
          {view === 'messages' && (
            <MessagesView
              entries={entries}
              sent={sent}
              preset={messageAudience}
              onPresetUsed={() => setMessageAudience(null)}
              onSent={() => load()}
            />
          )}
          {view === 'settings' && (
            <SettingsView user={currentUser} holidays={holidays} onHolidaysChange={setHolidays} onUserUpdated={onUserUpdated} />
          )}
        </>
      )}

      <PatientDetail patientId={openPatientId} onClose={() => setOpenPatientId(null)} onChanged={() => load()} role="clinician" />
      <AddPatientSheet open={showAdd} onClose={() => setShowAdd(false)} onAdded={() => load()} />
    </StaffShell>
  );
}

// ── Today ─────────────────────────────────────────────────────────────────────
function greeting(): string {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 18) return 'Good afternoon';
  return 'Good evening';
}

function TodayView({ user, entries, counts, onOpenPatient, onChanged, onAddPatient, onGoto, onFilterPatients, onMessage }: {
  user: User;
  entries: Entry[];
  counts: { active: number; today: number; week: number; followup: number; risk: number };
  onOpenPatient: (id: number) => void;
  onChanged: () => void;
  onAddPatient: () => void;
  onGoto: (v: View) => void;
  onFilterPatients: (f: PatientFilter) => void;
  onMessage: (ids: number[], template?: string) => void;
}) {
  const theme = useStaffTheme();
  const todays = entries.flatMap(e => e.insight.visits.filter(v => v.state === 'today').map(v => ({ entry: e, visit: v })));
  const followUps = entries.filter(e => e.insight.needsFollowUp);
  const highRisk = entries.filter(e => e.insight.isHighRisk && e.insight.isActive).slice(0, 5);
  const firstName = user.name.split(' ').slice(0, 2).join(' ');

  return (
    <div className="space-y-5">
      <div className={cn('rounded-2xl p-5 text-white relative overflow-hidden', theme.solid)}>
        <div className="absolute -right-6 -top-6 w-32 h-32 rounded-full bg-white/10" />
        <div className="absolute right-10 -bottom-10 w-24 h-24 rounded-full bg-white/10" />
        <div className="relative">
          <p className="text-xs font-semibold text-white/80">{greeting()},</p>
          <p className="text-xl font-extrabold mt-0.5">{firstName}</p>
          <p className="text-xs text-white/80 mt-1">{user.specialty || 'Clinician'}{user.facility_name && ` · ${user.facility_name}`}</p>
          <p className="text-sm font-bold mt-3">
            {counts.today > 0 ? `You have ${counts.today} visit${counts.today === 1 ? '' : 's'} today` : 'No visits today'}
            {counts.followup > 0 && ` · ${counts.followup} need follow-up`}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard label="In active care" value={counts.active} icon={Users} onClick={() => onFilterPatients('all')} />
        <StatCard label="Today's visits" value={counts.today} icon={CalendarCheck2} tone="info" onClick={() => onGoto('appointments')} />
        <StatCard label="Next 7 days" value={counts.week} icon={CalendarClock} tone="neutral" onClick={() => onFilterPatients('week')} />
        <StatCard label="Need follow-up" value={counts.followup} icon={AlertTriangle} tone="danger" onClick={() => onFilterPatients('followup')} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2 items-start">
        <Card>
          <CardHeader icon={CalendarCheck2} title="Today's visits" subtitle="Mark whether each mother attended" />
          {todays.length === 0 ? (
            <EmptyState icon={CalendarDays} title="No visits planned for today" hint="See upcoming visits on the Appointments tab." />
          ) : (
            <ul className="divide-y divide-slate-100">
              {todays.map(({ entry, visit }) => (
                <li key={`${entry.row.id}-${visit.week}`} className="px-4 py-3 flex items-center gap-3">
                  <button type="button" onClick={() => onOpenPatient(entry.row.id)} className="min-w-0 flex-1 text-left">
                    <p className="text-sm font-semibold text-slate-900 truncate">{entry.row.name}</p>
                    <p className="text-[11px] text-slate-500">Week {visit.week} · {entry.row.phone}</p>
                  </button>
                  <VisitActions patientId={entry.row.id} patientName={entry.row.name} visit={visit} onChanged={onChanged} compact />
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card>
          <CardHeader
            icon={AlertTriangle}
            title="Need follow-up"
            subtitle="Missed or unconfirmed visits"
            action={followUps.length > 0 ? (
              <Button variant="soft" size="sm" icon={Send} onClick={() => onMessage(followUps.map(e => e.row.id), 'missed')}>Message all</Button>
            ) : undefined}
          />
          {followUps.length === 0 ? (
            <EmptyState icon={CheckCircle2} title="All patients are on track" />
          ) : (
            <ul className="divide-y divide-slate-100">
              {followUps.slice(0, 8).map(e => {
                const missed = e.insight.missed[e.insight.missed.length - 1];
                const overdue = e.insight.overdue[0];
                return (
                  <li key={e.row.id} className="flex items-center gap-2 pr-3">
                    <button type="button" onClick={() => onOpenPatient(e.row.id)} className="flex-1 min-w-0 px-4 py-3 flex items-center gap-3 text-left hover:bg-slate-50">
                      <Avatar name={e.row.name} className="w-9 h-9" />
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-900 truncate">{e.row.name}</p>
                        <p className="text-[11px] text-red-600 truncate">
                          {missed ? `Missed week ${missed.week}${missed.record?.missed_reason ? ` — ${missedReasonLabel(missed.record.missed_reason)}` : ''}` : overdue ? `Week ${overdue.week} (${relativeDayLabel(overdue.date)}) — unconfirmed` : ''}
                        </p>
                      </div>
                    </button>
                    <a href={`tel:${e.row.phone}`} className="p-2.5 rounded-xl bg-emerald-50 text-emerald-700 shrink-0" aria-label={`Call ${e.row.name}`}>
                      <Phone className="w-4 h-4" />
                    </a>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        <Card>
          <CardHeader
            icon={HeartPulse}
            title="High risk"
            action={counts.risk > highRisk.length ? <Button variant="ghost" size="sm" onClick={() => onFilterPatients('risk')}>All ({counts.risk})</Button> : undefined}
          />
          {highRisk.length === 0 ? (
            <EmptyState icon={HeartPulse} title="No patients with risk notes" />
          ) : (
            <ul className="divide-y divide-slate-100">
              {highRisk.map(e => (
                <li key={e.row.id}>
                  <button type="button" onClick={() => onOpenPatient(e.row.id)} className="w-full px-4 py-3 text-left hover:bg-slate-50">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-semibold text-slate-900 truncate">{e.row.name}</p>
                      <Badge tone="accent">{e.insight.gaWeeks} weeks</Badge>
                    </div>
                    <p className="text-[11px] text-amber-700 truncate mt-0.5">{e.row.risk_notes}</p>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <div className="grid grid-cols-2 gap-3">
          <button type="button" onClick={onAddPatient} className="text-left">
            <Card className="p-4 h-full hover:shadow-md transition-all">
              <UserPlus className={cn('w-6 h-6', theme.text)} />
              <p className="text-sm font-bold text-slate-900 mt-2">Add patient</p>
              <p className="text-[11px] text-slate-500">Register new or link existing</p>
            </Card>
          </button>
          <button type="button" onClick={() => onGoto('messages')} className="text-left">
            <Card className="p-4 h-full hover:shadow-md transition-all">
              <Mail className={cn('w-6 h-6', theme.text)} />
              <p className="text-sm font-bold text-slate-900 mt-2">Send message</p>
              <p className="text-[11px] text-slate-500">To one or many patients</p>
            </Card>
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Patients ──────────────────────────────────────────────────────────────────
function PatientsView({ entries, counts, filter, onFilterChange, onOpen, onAdd }: {
  entries: Entry[];
  counts: { followup: number; risk: number; week: number; term: number; nodates: number };
  filter: PatientFilter;
  onFilterChange: (f: PatientFilter) => void;
  onOpen: (id: number) => void;
  onAdd: () => void;
}) {
  const [search, setSearch] = useState('');
  const theme = useStaffTheme();
  const list = entries
    .filter(e => matchesSearch(search, e.row.name, e.row.phone, e.row.id_number))
    .filter(({ insight }) => {
      switch (filter) {
        case 'followup': return insight.needsFollowUp;
        case 'risk': return insight.isHighRisk && insight.isActive;
        case 'week': return Boolean(insight.nextVisit && daysUntil(insight.nextVisit.date) <= 7);
        case 'term': return insight.isActive && insight.gaWeeks >= 36;
        case 'nodates': return !insight.hasDates;
        default: return true;
      }
    })
    .sort((a, b) => Number(b.insight.needsFollowUp) - Number(a.insight.needsFollowUp) || a.row.name.localeCompare(b.row.name));

  if (entries.length === 0) {
    return (
      <Card>
        <EmptyState icon={Users} title="You have no patients yet" hint="Register a new patient, or link an existing one with her phone number and password." action={<Button icon={UserPlus} onClick={onAdd}>Add patient</Button>} />
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      <SearchInput value={search} onChange={setSearch} placeholder="Search by name, phone or ID number..." />
      <FilterChips
        value={filter}
        onChange={onFilterChange}
        options={[
          { value: 'all', label: 'All', count: entries.length },
          { value: 'followup', label: 'Needs follow-up', count: counts.followup },
          { value: 'week', label: 'This week', count: counts.week },
          { value: 'risk', label: 'High risk', count: counts.risk },
          { value: 'term', label: '36+ weeks', count: counts.term },
          ...(counts.nodates ? [{ value: 'nodates' as PatientFilter, label: 'No dates', count: counts.nodates }] : [])
        ]}
      />
      {list.length === 0 ? (
        <Card><EmptyState icon={Users} title="No patients found" /></Card>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {list.map(({ row, insight }) => (
            <button key={row.id} type="button" onClick={() => onOpen(row.id)} className="text-left">
              <Card className={cn('p-4 h-full hover:shadow-md hover:border-slate-300 transition-all active:scale-[0.99]', insight.needsFollowUp && 'border-red-200')}>
                <div className="flex items-start gap-3">
                  <Avatar name={row.name} />
                  <div className="min-w-0 flex-1">
                    <p className="font-bold text-slate-900 truncate">{row.name}</p>
                    <p className="text-[11px] text-slate-500 truncate">{row.phone}{row.age && ` · ${row.age} years`}</p>
                  </div>
                  {insight.hasDates && (
                    <div className={cn('text-center px-2.5 py-1 rounded-xl shrink-0', theme.soft)}>
                      <p className={cn('text-base font-extrabold leading-none', theme.textStrong)}>{insight.gaWeeks}</p>
                      <p className={cn('text-[9px] font-bold', theme.text)}>Week</p>
                    </div>
                  )}
                </div>
                {insight.hasDates && (
                  <div className="mt-3 h-1.5 rounded-full bg-slate-100 overflow-hidden" title={`${insight.gaWeeks}/40`}>
                    <div className={cn('h-full rounded-full', theme.dot)} style={{ width: `${Math.min(100, (insight.gaWeeks / 40) * 100)}%` }} />
                  </div>
                )}
                <div className="flex flex-wrap items-center gap-1.5 mt-3">
                  {insight.needsFollowUp && <Badge tone="danger">Needs follow-up</Badge>}
                  {insight.isHighRisk && <Badge tone="warning"><AlertTriangle className="w-3 h-3" /> High risk</Badge>}
                  {!insight.hasDates && <Badge>No dates</Badge>}
                  {insight.nextVisit && (
                    <span className="text-[11px] text-slate-500 ml-auto">
                      Next: <strong className="text-slate-700">{relativeDayLabel(insight.nextVisit.date)}</strong>
                    </span>
                  )}
                </div>
              </Card>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// ── Appointments ──────────────────────────────────────────────────────────────
interface AgendaItem { entry: Entry; visit: VisitInfo }

function AppointmentsView({ entries, onOpenPatient, onChanged }: { entries: Entry[]; onOpenPatient: (id: number) => void; onChanged: () => void }) {
  const theme = useStaffTheme();
  const [mode, setMode] = useState<'upcoming' | 'action' | 'done'>('upcoming');
  const [day, setDay] = useState<number | null>(null); // offset from today, for the day strip

  const all: AgendaItem[] = entries.flatMap(entry => entry.insight.visits.map(visit => ({ entry, visit })));
  const upcoming = all
    .filter(i => (i.visit.state === 'today' || i.visit.state === 'upcoming') && daysUntil(i.visit.date) <= 30)
    .sort((a, b) => a.visit.date.getTime() - b.visit.date.getTime());
  const action = all
    .filter(i => i.visit.state === 'overdue' || (i.visit.state === 'missed' && i.entry.insight.needsFollowUp))
    .sort((a, b) => b.visit.date.getTime() - a.visit.date.getTime());
  const done = all
    .filter(i => i.visit.state === 'completed')
    .sort((a, b) => new Date(b.visit.record?.marked_at || b.visit.date).getTime() - new Date(a.visit.record?.marked_at || a.visit.date).getTime())
    .slice(0, 50);

  const strip = Array.from({ length: 14 }, (_, i) => {
    const d = startOfDay(new Date());
    d.setDate(d.getDate() + i);
    return { offset: i, date: d, count: upcoming.filter(u => daysUntil(u.visit.date) === i).length };
  });

  const list = mode === 'upcoming'
    ? upcoming.filter(i => day === null || daysUntil(i.visit.date) === day)
    : mode === 'action' ? action : done;

  // Group by calendar day
  const groups: { key: string; date: Date; items: AgendaItem[] }[] = [];
  for (const item of list) {
    const key = startOfDay(item.visit.date).toISOString();
    const g = groups[groups.length - 1];
    if (g && g.key === key) g.items.push(item);
    else groups.push({ key, date: item.visit.date, items: [item] });
  }

  return (
    <div className="space-y-4">
      <Segmented
        value={mode}
        onChange={(m) => { setMode(m); setDay(null); }}
        className="max-w-xl"
        options={[
          { value: 'upcoming', label: `Upcoming (${upcoming.length})` },
          { value: 'action', label: `Needs action (${action.length})` },
          { value: 'done', label: 'Completed' }
        ]}
      />

      {mode === 'upcoming' && (
        <div className="flex gap-2 overflow-x-auto no-scrollbar -mx-1 px-1 pb-1">
          {strip.map(s => {
            const active = day === s.offset;
            return (
              <button
                key={s.offset}
                type="button"
                onClick={() => setDay(active ? null : s.offset)}
                className={cn(
                  'shrink-0 w-14 py-2 rounded-2xl border text-center transition-all',
                  active ? cn(theme.solid, 'border-transparent') : 'bg-white border-slate-200',
                  (s.date.getDay() === 0 || s.date.getDay() === 6) && !active && 'bg-slate-50 text-slate-400'
                )}
              >
                <span className={cn('block text-[10px] font-semibold', active ? 'text-white/80' : 'text-slate-500')}>{WEEKDAYS[s.date.getDay()]}</span>
                <span className="block text-lg font-extrabold leading-tight">{s.date.getDate()}</span>
                <span className={cn('block text-[10px] font-bold', active ? 'text-white' : s.count ? theme.text : 'text-slate-300')}>{s.count || '·'}</span>
              </button>
            );
          })}
        </div>
      )}

      {groups.length === 0 ? (
        <Card>
          <EmptyState
            icon={mode === 'action' ? CheckCircle2 : CalendarDays}
            title={mode === 'upcoming' ? (day === null ? 'No visits in the next 30 days' : 'No visits on this day') : mode === 'action' ? 'No visits need action' : 'No completed visits recorded yet'}
          />
        </Card>
      ) : (
        <div className="space-y-4">
          {groups.map(g => (
            <section key={g.key}>
              <div className="flex items-baseline justify-between gap-2 px-1 mb-2">
                <h3 className="text-sm font-bold text-slate-800">{formatDual(g.date, true)}</h3>
                <span className={cn('text-xs font-semibold', daysUntil(g.date) === 0 ? theme.text : 'text-slate-500')}>{relativeDayLabel(g.date)}</span>
              </div>
              <Card>
                <ul className="divide-y divide-slate-100">
                  {g.items.map(({ entry, visit }) => (
                    <li key={`${entry.row.id}-${visit.week}`} className="px-4 py-3 flex items-center gap-3">
                      <button type="button" onClick={() => onOpenPatient(entry.row.id)} className="min-w-0 flex-1 text-left flex items-center gap-3">
                        <span className="w-10 text-center shrink-0">
                          <span className="block text-[10px] text-slate-400 font-semibold">Week</span>
                          <span className="block text-base font-extrabold text-slate-800 leading-none">{visit.week}</span>
                        </span>
                        <span className="min-w-0">
                          <span className="block text-sm font-semibold text-slate-900 truncate">{entry.row.name}</span>
                          <span className="flex flex-wrap items-center gap-1 mt-0.5">
                            <VisitStateBadge visit={visit} />
                            {visit.isShifted && <Badge tone="info">Shifted</Badge>}
                            {entry.insight.isHighRisk && <Badge tone="warning">High risk</Badge>}
                          </span>
                          {visit.record?.missed_reason && <span className="block text-[11px] text-red-600 mt-0.5 truncate">{missedReasonLabel(visit.record.missed_reason)}</span>}
                        </span>
                      </button>
                      {mode === 'action' && (
                        <a href={`tel:${entry.row.phone}`} className="p-2.5 rounded-xl bg-emerald-50 text-emerald-700 shrink-0" aria-label={`Call ${entry.row.name}`}>
                          <Phone className="w-4 h-4" />
                        </a>
                      )}
                      {mode !== 'done' && <VisitActions patientId={entry.row.id} patientName={entry.row.name} visit={visit} onChanged={onChanged} compact />}
                    </li>
                  ))}
                </ul>
              </Card>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}

// ── Messages ──────────────────────────────────────────────────────────────────
type Audience = 'all' | 'followup' | 'week' | 'risk' | 'custom';

function MessagesView({ entries, sent, preset, onPresetUsed, onSent }: {
  entries: Entry[];
  sent: SentReminder[];
  preset: { ids: number[]; template?: string } | null;
  onPresetUsed: () => void;
  onSent: () => void;
}) {
  const toast = useToast();
  const inputCls = useInputClass();
  const theme = useStaffTheme();
  const [audience, setAudience] = useState<Audience>('all');
  const [custom, setCustom] = useState<Set<number>>(new Set());
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerSearch, setPickerSearch] = useState('');
  const [title, setTitle] = useState(MESSAGE_TEMPLATES[0].title);
  const [message, setMessage] = useState('');
  const [type, setType] = useState<MessageType>('appointment');
  const [sending, setSending] = useState(false);
  const [historySearch, setHistorySearch] = useState('');

  const applyTemplate = (key: string) => {
    const t = MESSAGE_TEMPLATES.find(x => x.key === key);
    if (t) { setTitle(t.title); setMessage(t.message); setType(t.type); }
  };

  // Arriving from "message all follow-ups" on the Today tab.
  useEffect(() => {
    if (!preset) return;
    setAudience('custom');
    setCustom(new Set(preset.ids));
    if (preset.template) applyTemplate(preset.template);
    onPresetUsed();
  }, [preset]);

  const audiences: Record<Audience, number[]> = {
    all: entries.filter(e => e.row.is_active !== false).map(e => e.row.id),
    followup: entries.filter(e => e.insight.needsFollowUp).map(e => e.row.id),
    week: entries.filter(e => e.insight.nextVisit && daysUntil(e.insight.nextVisit.date) <= 7).map(e => e.row.id),
    risk: entries.filter(e => e.insight.isHighRisk && e.insight.isActive).map(e => e.row.id),
    custom: [...custom]
  };
  const recipients = audiences[audience];

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (recipients.length === 0 || !title.trim() || !message.trim()) return;
    if (recipients.length > 1 && !window.confirm(`This message will be sent to ${recipients.length} patients. Continue?`)) return;
    setSending(true);
    try {
      const res = await api.sendBulkReminder({ patient_ids: recipients, title: title.trim(), message: message.trim(), reminder_type: type });
      toast(`Message sent to ${res.sent.length} patient${res.sent.length === 1 ? '' : 's'}`);
      setMessage('');
      onSent();
    } catch (err: any) {
      toast(err.message || 'Could not send', 'danger');
    } finally {
      setSending(false);
    }
  };

  // Collapse one bulk send (same text within the same minute) into a single history row.
  const history = useMemo(() => {
    const groups: { key: string; first: SentReminder; names: string[]; read: number }[] = [];
    for (const r of sent) {
      const key = `${r.title}|${r.message}|${String(r.created_at).slice(0, 16)}`;
      const g = groups.find(x => x.key === key);
      if (g) {
        g.names.push(r.patient_name || '');
        if (r.is_read) g.read++;
      } else {
        groups.push({ key, first: r, names: [r.patient_name || ''], read: r.is_read ? 1 : 0 });
      }
    }
    return groups.filter(g => matchesSearch(historySearch, g.first.title, g.first.message, ...g.names));
  }, [sent, historySearch]);

  const pickerList = entries.filter(e => matchesSearch(pickerSearch, e.row.name, e.row.phone));

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] items-start">
      <Card>
        <CardHeader icon={Send} title="New message" subtitle="Patients see it in the app" />
        <form onSubmit={send} className="p-4 space-y-4">
          <div>
            <p className="text-xs font-semibold text-slate-700 mb-1.5">To whom?</p>
            <FilterChips
              value={audience}
              onChange={(a) => { setAudience(a); if (a === 'custom') setPickerOpen(true); }}
              options={[
                { value: 'all', label: 'All', count: audiences.all.length },
                { value: 'followup', label: 'Need follow-up', count: audiences.followup.length },
                { value: 'week', label: 'Visit this week', count: audiences.week.length },
                { value: 'risk', label: 'High risk', count: audiences.risk.length },
                { value: 'custom', label: 'Selected', count: custom.size }
              ]}
            />
            {audience === 'custom' && (
              <button type="button" onClick={() => setPickerOpen(true)} className={cn('mt-2 text-xs font-bold', theme.text)}>
                Choose patients ({custom.size}) →
              </button>
            )}
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-700 mb-1.5">Templates (sent in Amharic)</p>
            <div className="flex gap-2 overflow-x-auto md:overflow-visible md:flex-wrap no-scrollbar -mx-1 px-1">
              {MESSAGE_TEMPLATES.map(t => (
                <button key={t.key} type="button" onClick={() => applyTemplate(t.key)}
                  className="shrink-0 px-3 py-1.5 rounded-full border border-slate-200 bg-white text-xs font-semibold text-slate-600 hover:border-slate-300">
                  {t.label}
                </button>
              ))}
            </div>
          </div>
          <div className="grid grid-cols-[1fr_auto] gap-2">
            <Field label="Title" required>
              <input className={inputCls} value={title} onChange={(e) => setTitle(e.target.value)} required />
            </Field>
            <Field label="Type">
              <select className={inputCls} value={type} onChange={(e) => setType(e.target.value as MessageType)}>
                {(Object.keys(MESSAGE_TYPE_LABEL) as MessageType[]).map(t => <option key={t} value={t}>{MESSAGE_TYPE_LABEL[t]}</option>)}
              </select>
            </Field>
          </div>
          <Field label="Message" required hint={`${message.length} characters`}>
            <textarea className={inputCls} rows={4} value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Write your message here..." required />
          </Field>
          <Button type="submit" size="lg" icon={Send} className="w-full" disabled={sending || recipients.length === 0 || !message.trim()}>
            {sending ? 'Sending...' : `Send (${recipients.length})`}
          </Button>
        </form>
      </Card>

      <Card>
        <CardHeader icon={MessageSquare} title="Sent messages" subtitle={`${sent.length} in total`} />
        <div className="p-3 border-b border-slate-100">
          <SearchInput value={historySearch} onChange={setHistorySearch} placeholder="Search by message or patient name..." />
        </div>
        {history.length === 0 ? (
          <EmptyState icon={MessageSquare} title="You have not sent any messages yet" />
        ) : (
          <ul className="divide-y divide-slate-100 max-h-[70vh] overflow-y-auto">
            {history.map(g => (
              <li key={g.key} className="px-4 py-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-bold text-slate-900 truncate">{g.first.title}</p>
                  <span className="text-[10px] text-slate-400 shrink-0">{formatECEn(new Date(g.first.created_at))}</span>
                </div>
                <p className="text-xs text-slate-600 mt-0.5 line-clamp-2">{g.first.message}</p>
                <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                  <Badge>{MESSAGE_TYPE_LABEL[g.first.reminder_type as MessageType] || g.first.reminder_type}</Badge>
                  <span className="text-[11px] text-slate-500 truncate max-w-[60%]">
                    {g.names.length === 1 ? g.names[0] : `${g.names.length} patients`}
                  </span>
                  <span className="text-[10px] text-slate-400 ml-auto">{g.read}/{g.names.length} read</span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Sheet
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        title="Choose patients"
        subtitle={`${custom.size} selected`}
        footer={
          <div className="flex gap-2">
            <Button variant="secondary" className="flex-1" onClick={() => setCustom(custom.size === entries.length ? new Set() : new Set(entries.map(e => e.row.id)))}>
              {custom.size === entries.length ? 'Clear all' : 'Select all'}
            </Button>
            <Button className="flex-1" onClick={() => setPickerOpen(false)}>Done</Button>
          </div>
        }
      >
        <div className="space-y-3">
          <SearchInput value={pickerSearch} onChange={setPickerSearch} placeholder="Search..." />
          <ul className="space-y-1.5">
            {pickerList.map(e => {
              const checked = custom.has(e.row.id);
              return (
                <li key={e.row.id}>
                  <label className={cn('flex items-center gap-3 p-3 rounded-xl border bg-white cursor-pointer', checked ? theme.border : 'border-slate-200')}>
                    <input
                      type="checkbox"
                      className="w-5 h-5 accent-emerald-600"
                      checked={checked}
                      onChange={() => setCustom(prev => {
                        const next = new Set(prev);
                        next.has(e.row.id) ? next.delete(e.row.id) : next.add(e.row.id);
                        return next;
                      })}
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-semibold text-slate-900 truncate">{e.row.name}</span>
                      <span className="block text-[11px] text-slate-500">{e.row.phone}</span>
                    </span>
                    {e.insight.needsFollowUp && <Badge tone="danger">Follow-up</Badge>}
                  </label>
                </li>
              );
            })}
          </ul>
        </div>
      </Sheet>
    </div>
  );
}

// ── Add patient ───────────────────────────────────────────────────────────────
function AddPatientSheet({ open, onClose, onAdded }: { open: boolean; onClose: () => void; onAdded: () => void }) {
  const [mode, setMode] = useState<'new' | 'link'>('new');
  return (
    <Sheet open={open} onClose={onClose} title="Add patient" wide>
      <div className="space-y-4">
        <Segmented
          value={mode}
          onChange={setMode}
          options={[
            { value: 'new', label: 'Register new', icon: UserPlus },
            { value: 'link', label: 'Link existing', icon: Link2 }
          ]}
        />
        {mode === 'new' ? (
          <PatientForm
            onSubmit={async (payload) => {
              const res = await api.registerNewPatient(payload);
              onAdded();
              return { tempPassword: res.patient?.tempPassword };
            }}
          />
        ) : (
          <LinkPatientForm onLinked={() => { onAdded(); onClose(); }} />
        )}
      </div>
    </Sheet>
  );
}

function LinkPatientForm({ onLinked }: { onLinked: () => void }) {
  const toast = useToast();
  const inputCls = useInputClass();
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await api.addPatientByCredentials(phone.trim(), password, notes.trim() || undefined);
      toast('Patient added to your list');
      onLinked();
    } catch (err: any) {
      setError(err.message || 'Could not link the patient');
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-3">
      <Alert tone="info">If the mother already registered in the app, ask her to enter her phone number and password to confirm her consent.</Alert>
      {error && <Alert tone="danger">{error}</Alert>}
      <Field label="Patient's phone number" required>
        <input className={inputCls} type="tel" inputMode="tel" required value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="09..." />
      </Field>
      <Field label="Patient's password" required>
        <input className={inputCls} type="password" required value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="off" />
      </Field>
      <Field label="Notes">
        <textarea className={inputCls} rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />
      </Field>
      <Button type="submit" size="lg" icon={Link2} className="w-full" disabled={busy}>{busy ? 'Linking...' : 'Link patient'}</Button>
    </form>
  );
}

// ── Settings ──────────────────────────────────────────────────────────────────
function SettingsView({ user, holidays, onHolidaysChange, onUserUpdated }: {
  user: User;
  holidays: CustomHoliday[];
  onHolidaysChange: (h: CustomHoliday[]) => void;
  onUserUpdated: (u: User) => void;
}) {
  const [section, setSection] = useState<'account' | 'holidays'>('account');
  return (
    <div className="space-y-4">
      <Segmented
        value={section}
        onChange={setSection}
        className="max-w-md"
        options={[
          { value: 'account', label: 'My account', icon: UserCog },
          { value: 'holidays', label: 'Holidays', icon: CalendarDays }
        ]}
      />
      {section === 'account' && <AccountSettings user={user} onUserUpdated={onUserUpdated} />}
      {section === 'holidays' && (
        <>
          <p className="text-xs text-slate-500 px-1">Holidays are added by the system administrator. The dates shown here are used to move visits.</p>
          <HolidaySettings holidays={holidays} onHolidaysChange={onHolidaysChange} editable={false} />
        </>
      )}
    </div>
  );
}
