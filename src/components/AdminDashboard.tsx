import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle, Ban, CalendarDays, CalendarRange, ChevronRight, ClipboardList, Download, HeartPulse,
  LayoutDashboard, Link2, Phone, Printer, Settings2, Shield, ShieldCheck, Stethoscope, UserCog, UserPlus, Users
} from 'lucide-react';
import { api } from '../api';
import type { AdminAccountRow, AdminClinicianRow, AdminPatientRow, AdminStats, CustomHoliday, User } from '../types';
import { getCustomHolidays, setCustomHolidays } from '../lib/ethiopian-calendar';
import { BUILT_IN_HOLIDAYS, currentEthiopianYear, holidayDisplayName, presetYMD } from '../lib/holidays';
import { PatientInsight, daysUntil, formatDual, getPatientInsight, matchesSearch, missedReasonLabel, relativeDayLabel } from '../lib/staff';
import { downloadCsv, dateStamp } from '../lib/export';
import { parseLocalYMD } from '../lib/ethiopian-calendar';
import { cn } from '../lib/utils';
import { StaffRoot, StaffShell, StaffTab } from './staff/StaffShell';
import {
  Alert, Avatar, Badge, Button, Card, CardHeader, EmptyState, FilterChips, LoadingBlock, SearchInput, SectionTitle,
  Segmented, Sheet, StatCard, useInputClass, useStaffTheme, useToast
} from './staff/ui';
import { PatientForm } from './staff/PatientForm';
import { StaffAccountForm } from './staff/StaffAccountForm';
import { AccountCard, PatientDetail } from './staff/PatientDetail';
import { HolidaySettings } from './staff/HolidaySettings';
import { AccountSettings, SystemStatusCard } from './staff/AccountSettings';

type AdminTab = 'dashboard' | 'registration' | 'patients' | 'clinicians';
type View = AdminTab | 'settings';
type PatientFilter = 'all' | 'followup' | 'risk' | 'unassigned' | 'week' | 'inactive';
type RegistrationKind = 'patient' | 'clinician' | 'admin' | 'assign';

interface AdminDashboardProps {
  currentUser: User;
  onLogout: () => void;
  onUserUpdated: (u: User) => void;
}

interface PatientEntry {
  row: AdminPatientRow;
  insight: PatientInsight;
}

export const AdminDashboard: React.FC<AdminDashboardProps> = (props) => (
  <StaffRoot role="admin">
    <AdminPortal {...props} />
  </StaffRoot>
);

function AdminPortal({ currentUser, onLogout, onUserUpdated }: AdminDashboardProps) {
  const [view, setView] = useState<View>('dashboard');
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [patients, setPatients] = useState<AdminPatientRow[]>([]);
  const [clinicians, setClinicians] = useState<AdminClinicianRow[]>([]);
  const [admins, setAdmins] = useState<AdminAccountRow[]>([]);
  const [holidays, setHolidays] = useState<CustomHoliday[]>(() => getCustomHolidays());
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [patientFilter, setPatientFilter] = useState<PatientFilter>('all');
  const [registrationKind, setRegistrationKind] = useState<RegistrationKind>('patient');
  const [openPatientId, setOpenPatientId] = useState<number | null>(null);
  const [openClinicianId, setOpenClinicianId] = useState<number | null>(null);

  const load = useCallback(async (initial = false) => {
    initial ? setLoading(true) : setRefreshing(true);
    setLoadError(null);
    try {
      const [s, p, c, a, h] = await Promise.all([
        api.getAdminOverview(),
        api.getAllPatients(),
        api.getAllClinicians(),
        api.getAllAdmins(),
        api.getHolidays().catch(() => ({ holidays: getCustomHolidays() }))
      ]);
      setStats(s.stats);
      setPatients(p.patients || []);
      setClinicians(c.clinicians || []);
      setAdmins(a.admins || []);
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

  // Insights depend on holidays (visits shift past them), so recompute when they change.
  const entries: PatientEntry[] = useMemo(
    () => patients.map(row => ({ row, insight: getPatientInsight(row) })),
    [patients, holidays]
  );

  const counts = useMemo(() => ({
    followup: entries.filter(e => e.insight.needsFollowUp).length,
    risk: entries.filter(e => e.insight.isHighRisk && e.insight.isActive).length,
    unassigned: entries.filter(e => e.row.clinicians.length === 0).length,
    week: entries.filter(e => e.insight.nextVisit && daysUntil(e.insight.nextVisit.date) <= 7).length,
    inactive: entries.filter(e => e.row.is_active === false).length,
    active: entries.filter(e => e.insight.isActive).length
  }), [entries]);

  const openPatients = (filter: PatientFilter) => {
    setPatientFilter(filter);
    setView('patients');
  };
  const openRegistration = (kind: RegistrationKind) => {
    setRegistrationKind(kind);
    setView('registration');
  };

  const tabs: StaffTab<AdminTab>[] = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'registration', label: 'Registration', icon: UserPlus },
    { id: 'patients', label: 'Patients', icon: Users, badge: counts.followup },
    { id: 'clinicians', label: 'Clinicians', icon: Stethoscope }
  ];

  const titles: Record<View, [string, string]> = {
    dashboard: ['Dashboard', formatDual(new Date(), true)],
    registration: ['Registration', 'Register patients, clinicians and admins'],
    patients: ['Patients', `${patients.length} registered mothers`],
    clinicians: ['Clinicians', `${clinicians.length} clinicians`],
    settings: ['Settings', 'Holidays, accounts and system']
  };

  const exportPatients = (list: PatientEntry[]) => downloadCsv<PatientEntry>(`enat-agar-patients-${dateStamp()}.csv`, list, [
    { header: 'Name', value: e => e.row.name },
    { header: 'Phone', value: e => e.row.phone },
    { header: 'MRN', value: e => e.row.id_number },
    { header: 'Age', value: e => e.row.age },
    { header: 'GA (weeks)', value: e => (e.insight.hasDates ? `${e.insight.gaWeeks}+${e.insight.gaDays}` : '') },
    { header: 'EDD (GC)', value: e => (e.insight.edd ? dateStamp(e.insight.edd) : '') },
    { header: 'Next visit (GC)', value: e => (e.insight.nextVisit ? dateStamp(e.insight.nextVisit.date) : '') },
    { header: 'Next visit week', value: e => e.insight.nextVisit?.week },
    { header: 'Missed visits', value: e => e.insight.missed.length },
    { header: 'Needs follow-up', value: e => (e.insight.needsFollowUp ? 'yes' : '') },
    { header: 'Risk notes', value: e => e.row.risk_notes },
    { header: 'Clinicians', value: e => e.row.clinicians.map(c => c.name).join('; ') },
    { header: 'Account', value: e => (e.row.is_active === false ? 'deactivated' : 'active') },
    { header: 'Registered', value: e => (e.row.created_at ? String(e.row.created_at).slice(0, 10) : '') }
  ]);

  const exportClinicians = () => downloadCsv<AdminClinicianRow>(`enat-agar-clinicians-${dateStamp()}.csv`, clinicians, [
    { header: 'Name', value: c => c.name },
    { header: 'Phone', value: c => c.phone },
    { header: 'Staff ID', value: c => c.id_number },
    { header: 'Specialty', value: c => c.specialty },
    { header: 'Facility', value: c => c.facility_name },
    { header: 'Patients', value: c => c.patient_count },
    { header: 'Account', value: c => (c.is_active === false ? 'deactivated' : 'active') }
  ]);

  const headerActions = view === 'patients' ? (
    <>
      <Button variant="secondary" size="sm" icon={Download} onClick={() => exportPatients(entries)}>CSV</Button>
      <Button variant="secondary" size="sm" icon={Printer} onClick={() => window.print()}>Print</Button>
      <Button size="sm" icon={UserPlus} onClick={() => openRegistration('patient')}>Register patient</Button>
    </>
  ) : view === 'clinicians' ? (
    <>
      <Button variant="secondary" size="sm" icon={Download} onClick={exportClinicians}>CSV</Button>
      <Button size="sm" icon={UserPlus} onClick={() => openRegistration('clinician')}>Register clinician</Button>
    </>
  ) : undefined;

  const openPatient = patients.find(p => p.id === openPatientId);
  const openClinician = clinicians.find(c => c.id === openClinicianId) || null;

  return (
    <StaffShell
      role="admin"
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
          {view === 'dashboard' && (
            <DashboardView
              stats={stats}
              entries={entries}
              clinicians={clinicians}
              holidays={holidays}
              counts={counts}
              onOpenPatients={openPatients}
              onOpenPatient={setOpenPatientId}
              onOpenClinician={setOpenClinicianId}
              onRegister={openRegistration}
              onOpenSettings={() => setView('settings')}
            />
          )}
          {view === 'registration' && (
            <RegistrationView
              kind={registrationKind}
              onKindChange={setRegistrationKind}
              clinicians={clinicians}
              entries={entries}
              onCreated={() => load()}
            />
          )}
          {view === 'patients' && (
            <PatientsView
              entries={entries}
              clinicians={clinicians}
              filter={patientFilter}
              onFilterChange={setPatientFilter}
              counts={counts}
              onOpen={setOpenPatientId}
              onExport={exportPatients}
            />
          )}
          {view === 'clinicians' && (
            <CliniciansView clinicians={clinicians} entries={entries} onOpen={setOpenClinicianId} onRegister={() => openRegistration('clinician')} />
          )}
          {view === 'settings' && (
            <SettingsView
              currentUser={currentUser}
              admins={admins}
              holidays={holidays}
              onHolidaysChange={setHolidays}
              onUserUpdated={onUserUpdated}
              onChanged={() => load()}
              onAddAdmin={() => openRegistration('admin')}
            />
          )}
        </>
      )}

      <PatientDetail
        patientId={openPatientId}
        onClose={() => setOpenPatientId(null)}
        onChanged={() => load()}
        role="admin"
        clinicians={clinicians}
        careTeam={openPatient?.clinicians}
        isActive={openPatient?.is_active !== false}
      />
      <ClinicianSheet
        clinician={openClinician}
        entries={entries}
        onClose={() => setOpenClinicianId(null)}
        onOpenPatient={(id) => setOpenPatientId(id)}
        onChanged={() => load()}
      />
    </StaffShell>
  );
}

// ── Dashboard ─────────────────────────────────────────────────────────────────
function DashboardView({ stats, entries, clinicians, holidays, counts, onOpenPatients, onOpenPatient, onOpenClinician, onRegister, onOpenSettings }: {
  stats: AdminStats | null;
  entries: PatientEntry[];
  clinicians: AdminClinicianRow[];
  holidays: CustomHoliday[];
  counts: { followup: number; risk: number; unassigned: number; week: number; inactive: number; active: number };
  onOpenPatients: (f: PatientFilter) => void;
  onOpenPatient: (id: number) => void;
  onOpenClinician: (id: number) => void;
  onRegister: (k: RegistrationKind) => void;
  onOpenSettings: () => void;
}) {
  const theme = useStaffTheme();
  const followUps = entries.filter(e => e.insight.needsFollowUp).slice(0, 6);
  const thisWeek = entries
    .filter(e => e.insight.nextVisit && daysUntil(e.insight.nextVisit.date) <= 7)
    .sort((a, b) => a.insight.nextVisit!.date.getTime() - b.insight.nextVisit!.date.getTime())
    .slice(0, 6);
  const activeClinicians = clinicians.filter(c => c.is_active !== false);
  const maxLoad = Math.max(1, ...activeClinicians.map(c => c.patient_count));

  const upcomingHolidays = useMemo(() => {
    const year = currentEthiopianYear();
    const all = [
      ...holidays.map(h => ({ name: holidayDisplayName(h.name), date: parseLocalYMD(h.holiday_date) })),
      ...[year, year + 1].flatMap(y => BUILT_IN_HOLIDAYS.map(b => ({ name: b.english, date: parseLocalYMD(presetYMD(b, y)!) })))
    ];
    return all.filter(h => daysUntil(h.date) >= 0).sort((a, b) => a.date.getTime() - b.date.getTime()).slice(0, 4);
  }, [holidays]);

  const completed = stats?.completedAppointments ?? 0;
  const missed = stats?.missedAppointments ?? 0;
  const attendance = completed + missed > 0 ? Math.round((completed / (completed + missed)) * 100) : null;

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3">
        <StatCard label="Registered mothers" value={entries.length} icon={Users} hint={`${counts.active} in active care`} onClick={() => onOpenPatients('all')} />
        <StatCard label="Active clinicians" value={activeClinicians.length} icon={Stethoscope} tone="success" hint={`${clinicians.length} in total`} />
        <StatCard label="Need follow-up" value={counts.followup} icon={AlertTriangle} tone="danger" hint="Missed / unconfirmed" onClick={() => onOpenPatients('followup')} />
        <StatCard label="Visits this week" value={counts.week} icon={CalendarRange} tone="info" hint="Next 7 days" onClick={() => onOpenPatients('week')} />
        <StatCard label="High risk" value={counts.risk} icon={HeartPulse} tone="warning" onClick={() => onOpenPatients('risk')} />
        <StatCard label="Unassigned" value={counts.unassigned} icon={Link2} tone={counts.unassigned ? 'warning' : 'neutral'} hint="No clinician" onClick={() => onOpenPatients('unassigned')} />
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <Button variant="secondary" icon={UserPlus} onClick={() => onRegister('patient')}>Patient</Button>
        <Button variant="secondary" icon={Stethoscope} onClick={() => onRegister('clinician')}>Clinician</Button>
        <Button variant="secondary" icon={Link2} onClick={() => onRegister('assign')}>Assign</Button>
        <Button variant="secondary" icon={CalendarDays} onClick={onOpenSettings}>Holidays</Button>
      </div>

      <div className="grid gap-4 lg:grid-cols-2 items-start">
        <Card>
          <CardHeader
            icon={AlertTriangle}
            title="Mothers needing follow-up"
            subtitle="Missed a visit, or a visit in the last 14 days is unconfirmed"
            action={counts.followup > followUps.length ? <Button variant="ghost" size="sm" onClick={() => onOpenPatients('followup')}>All ({counts.followup})</Button> : undefined}
          />
          {followUps.length === 0 ? (
            <EmptyState icon={ShieldCheck} title="Everyone is on track" hint="No missed or unconfirmed visits." />
          ) : (
            <ul className="divide-y divide-slate-100">
              {followUps.map(e => <li key={e.row.id} className="flex items-center gap-2 pr-3"><PatientRowCompact entry={e} onOpen={onOpenPatient} /></li>)}
            </ul>
          )}
        </Card>

        <Card>
          <CardHeader icon={CalendarRange} title="This week's visits" subtitle="All facilities" />
          {thisWeek.length === 0 ? (
            <EmptyState icon={CalendarDays} title="No visits in the next 7 days" />
          ) : (
            <ul className="divide-y divide-slate-100">
              {thisWeek.map(e => (
                <li key={e.row.id}>
                  <button type="button" onClick={() => onOpenPatient(e.row.id)} className="w-full px-4 py-3 flex items-center gap-3 text-left hover:bg-slate-50">
                    <div className={cn('w-12 text-center rounded-xl py-1.5 shrink-0', theme.soft)}>
                      <span className={cn('block text-[10px] font-bold', theme.text)}>Week</span>
                      <span className={cn('block text-base font-extrabold leading-none', theme.textStrong)}>{e.insight.nextVisit!.week}</span>
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-slate-900 truncate">{e.row.name}</p>
                      <p className="text-[11px] text-slate-500 truncate">{formatDual(e.insight.nextVisit!.date, true)}</p>
                    </div>
                    <Badge tone={daysUntil(e.insight.nextVisit!.date) === 0 ? 'accent' : 'neutral'}>{relativeDayLabel(e.insight.nextVisit!.date)}</Badge>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card>
          <CardHeader icon={Stethoscope} title="Clinician workload" subtitle="Patients assigned to each clinician" />
          {activeClinicians.length === 0 ? (
            <EmptyState icon={Stethoscope} title="No clinicians registered yet" action={<Button size="sm" onClick={() => onRegister('clinician')}>Register clinician</Button>} />
          ) : (
            <ul className="p-4 space-y-3">
              {[...activeClinicians].sort((a, b) => b.patient_count - a.patient_count).slice(0, 8).map(c => (
                <li key={c.id}>
                  <button type="button" onClick={() => onOpenClinician(c.id)} className="w-full text-left group">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-slate-800 truncate group-hover:underline">{c.name}</span>
                      <span className="text-slate-500 tabular-nums shrink-0">{c.patient_count}</span>
                    </div>
                    <div className="mt-1 h-2 rounded-full bg-slate-100 overflow-hidden">
                      <div className={cn('h-full rounded-full', theme.dot)} style={{ width: `${(c.patient_count / maxLoad) * 100}%` }} />
                    </div>
                    <p className="text-[10px] text-slate-400 mt-0.5 truncate">{c.facility_name}</p>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <div className="space-y-4">
          <Card>
            <CardHeader icon={ClipboardList} title="Visit outcomes" subtitle="As recorded by clinicians" />
            <div className="p-4 grid grid-cols-3 gap-3 text-center">
              <div>
                <p className="text-2xl font-extrabold text-emerald-600 tabular-nums">{completed}</p>
                <p className="text-[11px] text-slate-500">Completed</p>
              </div>
              <div>
                <p className="text-2xl font-extrabold text-red-600 tabular-nums">{missed}</p>
                <p className="text-[11px] text-slate-500">Missed</p>
              </div>
              <div>
                <p className="text-2xl font-extrabold text-slate-800 tabular-nums">{attendance === null ? '—' : `${attendance}%`}</p>
                <p className="text-[11px] text-slate-500">Attendance rate</p>
              </div>
            </div>
          </Card>
          <Card>
            <CardHeader
              icon={CalendarDays}
              title="Upcoming holidays"
              action={<Button variant="ghost" size="sm" onClick={onOpenSettings}>Manage</Button>}
            />
            <ul className="divide-y divide-slate-100">
              {upcomingHolidays.map(h => (
                <li key={h.name + h.date.toISOString()} className="px-4 py-2.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-800 truncate">{h.name}</p>
                    <p className="text-[11px] text-slate-500">{formatDual(h.date, true)}</p>
                  </div>
                  <span className="text-[11px] font-semibold text-slate-500 shrink-0">{relativeDayLabel(h.date)}</span>
                </li>
              ))}
            </ul>
          </Card>
        </div>
      </div>
    </div>
  );
}

function followUpReason(insight: PatientInsight): string {
  const lastMissed = insight.missed[insight.missed.length - 1];
  if (lastMissed) return `Missed week ${lastMissed.week}${lastMissed.record?.missed_reason ? ` — ${missedReasonLabel(lastMissed.record.missed_reason)}` : ''}`;
  const overdue = insight.overdue[0];
  if (overdue) return `Week ${overdue.week} (${relativeDayLabel(overdue.date)}) not confirmed`;
  return '';
}

function PatientRowCompact({ entry: { row, insight }, onOpen }: { entry: PatientEntry; onOpen: (id: number) => void }) {
  return (
    <>
      <button type="button" onClick={() => onOpen(row.id)} className="flex-1 min-w-0 px-4 py-3 flex items-center gap-3 text-left hover:bg-slate-50">
        <Avatar name={row.name} className="w-9 h-9" />
        <div className="min-w-0">
          <p className="text-sm font-semibold text-slate-900 truncate">{row.name}</p>
          <p className="text-[11px] text-red-600 truncate">{followUpReason(insight)}</p>
          <p className="text-[11px] text-slate-400 truncate">{row.clinicians.map(c => c.name).join(', ') || 'Unassigned'}</p>
        </div>
      </button>
      <a href={`tel:${row.phone}`} className="p-2.5 rounded-xl bg-emerald-50 text-emerald-700 shrink-0" aria-label={`Call ${row.name}`}>
        <Phone className="w-4 h-4" />
      </a>
    </>
  );
}

// ── Registration ──────────────────────────────────────────────────────────────
function RegistrationView({ kind, onKindChange, clinicians, entries, onCreated }: {
  kind: RegistrationKind;
  onKindChange: (k: RegistrationKind) => void;
  clinicians: AdminClinicianRow[];
  entries: PatientEntry[];
  onCreated: () => void;
}) {
  const facilities = useMemo(
    () => [...new Set(clinicians.map(c => c.facility_name).filter((f): f is string => Boolean(f)))],
    [clinicians]
  );
  const descriptions: Record<RegistrationKind, string> = {
    patient: 'Register a new mother and assign her to a clinician. She signs in with her phone number and the password you give her.',
    clinician: 'Register a midwife, nurse or doctor. Clinicians can follow their patients and send them messages.',
    admin: 'Add another system administrator.',
    assign: 'Assign patients to clinicians or move them from one clinician to another.'
  };

  return (
    <div className="max-w-3xl space-y-4">
      <Segmented
        value={kind}
        onChange={onKindChange}
        options={[
          { value: 'patient', label: 'Patient', icon: Users },
          { value: 'clinician', label: 'Clinician', icon: Stethoscope },
          { value: 'admin', label: 'Admin', icon: Shield },
          { value: 'assign', label: 'Assign', icon: Link2 }
        ]}
      />
      <p className="text-xs text-slate-500 px-1">{descriptions[kind]}</p>
      <Card className="p-4 sm:p-6">
        {kind === 'patient' && (
          <PatientForm
            clinicians={clinicians}
            onSubmit={async (payload) => {
              const res = await api.adminRegisterPatient(payload);
              onCreated();
              return { tempPassword: res.tempPassword };
            }}
          />
        )}
        {kind === 'clinician' && (
          <div key="clinician"><StaffAccountForm
            kind="clinician"
            facilities={facilities}
            onSubmit={async (payload) => {
              const res = await api.createClinician(payload);
              onCreated();
              return { tempPassword: res.tempPassword };
            }}
          /></div>
        )}
        {kind === 'admin' && (
          <div key="admin"><StaffAccountForm
            kind="admin"
            facilities={facilities}
            onSubmit={async (payload) => {
              const res = await api.createAdmin(payload);
              onCreated();
              return { tempPassword: res.tempPassword };
            }}
          /></div>
        )}
        {kind === 'assign' && <AssignPanel clinicians={clinicians} entries={entries} onChanged={onCreated} />}
      </Card>
    </div>
  );
}

function AssignPanel({ clinicians, entries, onChanged }: { clinicians: AdminClinicianRow[]; entries: PatientEntry[]; onChanged: () => void }) {
  const toast = useToast();
  const inputCls = useInputClass();
  const [search, setSearch] = useState('');
  const [showAll, setShowAll] = useState(false);
  const [choice, setChoice] = useState<Record<number, string>>({});
  const [busyId, setBusyId] = useState<number | null>(null);
  const active = clinicians.filter(c => c.is_active !== false);

  const list = entries
    .filter(e => (showAll ? true : e.row.clinicians.length === 0))
    .filter(e => matchesSearch(search, e.row.name, e.row.phone, e.row.id_number))
    .slice(0, 50);

  const assign = async (entry: PatientEntry) => {
    const clinicianId = Number(choice[entry.row.id]);
    if (!clinicianId) return;
    setBusyId(entry.row.id);
    try {
      await api.assignPatient(entry.row.id, clinicianId, entry.row.clinicians.length > 0);
      toast(`${entry.row.name} assigned`);
      setChoice(c => ({ ...c, [entry.row.id]: '' }));
      onChanged();
    } catch (err: any) {
      toast(err.message || 'Could not assign', 'danger');
    } finally {
      setBusyId(null);
    }
  };

  if (active.length === 0) {
    return <EmptyState icon={Stethoscope} title="Register a clinician first" hint="At least one active clinician is needed to assign patients." />;
  }

  return (
    <div className="space-y-4">
      <SearchInput value={search} onChange={setSearch} placeholder="Search by name or phone..." />
      <FilterChips
        value={showAll ? 'all' : 'unassigned'}
        onChange={(v) => setShowAll(v === 'all')}
        options={[
          { value: 'unassigned', label: 'Unassigned', count: entries.filter(e => e.row.clinicians.length === 0).length },
          { value: 'all', label: 'All (to move)', count: entries.length }
        ]}
      />
      {list.length === 0 ? (
        <EmptyState icon={ShieldCheck} title={showAll ? 'No patients found' : 'All patients are assigned'} />
      ) : (
        <ul className="space-y-2">
          {list.map(e => (
            <li key={e.row.id} className="p-3 rounded-xl border border-slate-200 bg-white space-y-2.5 sm:space-y-0 sm:flex sm:items-center sm:gap-3">
              <div className="flex items-center gap-3 min-w-0 sm:flex-1">
                <Avatar name={e.row.name} className="w-9 h-9" />
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-900 truncate">{e.row.name}</p>
                  <p className="text-[11px] text-slate-500 truncate">
                    {e.row.phone}{e.row.clinicians.length > 0 && <> · Now: {e.row.clinicians.map(c => c.name).join(', ')}</>}
                  </p>
                </div>
              </div>
              <div className="flex gap-2 sm:w-80 shrink-0">
                <select className={cn(inputCls, 'min-h-[40px] py-2')} value={choice[e.row.id] || ''} onChange={(ev) => setChoice(c => ({ ...c, [e.row.id]: ev.target.value }))}>
                  <option value="">Select a clinician...</option>
                  {active.filter(c => !e.row.clinicians.some(x => x.id === c.id)).map(c => (
                    <option key={c.id} value={c.id}>{c.name} ({c.patient_count})</option>
                  ))}
                </select>
                <Button size="sm" disabled={!choice[e.row.id] || busyId === e.row.id} onClick={() => assign(e)}>
                  {e.row.clinicians.length > 0 ? 'Move' : 'Assign'}
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

// ── Patients ──────────────────────────────────────────────────────────────────
function PatientsView({ entries, clinicians, filter, onFilterChange, counts, onOpen, onExport }: {
  entries: PatientEntry[];
  clinicians: AdminClinicianRow[];
  filter: PatientFilter;
  onFilterChange: (f: PatientFilter) => void;
  counts: { followup: number; risk: number; unassigned: number; week: number; inactive: number };
  onOpen: (id: number) => void;
  onExport: (list: PatientEntry[]) => void;
}) {
  const [search, setSearch] = useState('');
  const [clinicianId, setClinicianId] = useState('');
  const inputCls = useInputClass();

  const filtered = entries.filter(({ row, insight }) => {
    if (!matchesSearch(search, row.name, row.phone, row.id_number)) return false;
    if (clinicianId && !row.clinicians.some(c => String(c.id) === clinicianId)) return false;
    switch (filter) {
      case 'followup': return insight.needsFollowUp;
      case 'risk': return insight.isHighRisk && insight.isActive;
      case 'unassigned': return row.clinicians.length === 0;
      case 'week': return Boolean(insight.nextVisit && daysUntil(insight.nextVisit.date) <= 7);
      case 'inactive': return row.is_active === false;
      default: return true;
    }
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row gap-2">
        <div className="flex-1"><SearchInput value={search} onChange={setSearch} placeholder="Search by name, phone or ID number..." /></div>
        <select className={cn(inputCls, 'sm:w-56')} value={clinicianId} onChange={(e) => setClinicianId(e.target.value)} aria-label="Filter by clinician">
          <option value="">All clinicians</option>
          {clinicians.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      </div>
      <div className="print:hidden">
        <FilterChips
          value={filter}
          onChange={onFilterChange}
          options={[
            { value: 'all', label: 'All', count: entries.length },
            { value: 'followup', label: 'Needs follow-up', count: counts.followup },
            { value: 'week', label: 'This week', count: counts.week },
            { value: 'risk', label: 'High risk', count: counts.risk },
            { value: 'unassigned', label: 'Unassigned', count: counts.unassigned },
            { value: 'inactive', label: 'Deactivated', count: counts.inactive }
          ]}
        />
      </div>

      <div className="flex items-center justify-between px-0.5">
        <p className="text-xs text-slate-500">{filtered.length} patients</p>
        {filtered.length !== entries.length && filtered.length > 0 && (
          <button type="button" onClick={() => onExport(filtered)} className="text-xs font-semibold text-slate-600 hover:underline print:hidden">
            Download filtered CSV
          </button>
        )}
      </div>

      {filtered.length === 0 ? (
        <Card><EmptyState icon={Users} title="No patients found" hint="Change the search or filter." /></Card>
      ) : (
        <>
          {/* Phone: cards */}
          <ul className="md:hidden space-y-2 print:hidden">
            {filtered.map(e => (
              <li key={e.row.id}>
                <button type="button" onClick={() => onOpen(e.row.id)} className="w-full text-left">
                  <Card className="p-3.5 flex items-center gap-3 active:scale-[0.99] transition-transform">
                    <Avatar name={e.row.name} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <p className="text-sm font-bold text-slate-900 truncate">{e.row.name}</p>
                        {e.row.is_active === false && <Ban className="w-3.5 h-3.5 text-slate-400 shrink-0" />}
                      </div>
                      <p className="text-[11px] text-slate-500 truncate">{e.row.phone} · {e.row.clinicians.map(c => c.name).join(', ') || 'Unassigned'}</p>
                      <div className="flex flex-wrap gap-1 mt-1.5">
                        {e.insight.hasDates && <Badge tone="accent">{e.insight.gaWeeks} weeks</Badge>}
                        {e.insight.needsFollowUp && <Badge tone="danger">Follow-up</Badge>}
                        {e.insight.isHighRisk && <Badge tone="warning">High risk</Badge>}
                        {e.insight.nextVisit && <Badge>{relativeDayLabel(e.insight.nextVisit.date)}</Badge>}
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-slate-300 shrink-0" />
                  </Card>
                </button>
              </li>
            ))}
          </ul>

          {/* Desktop + print: table */}
          <Card className="hidden md:block print:block overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                  <tr>
                    <th className="px-4 py-3">Patient</th>
                    <th className="px-4 py-3">Gestational age</th>
                    <th className="px-4 py-3">Next visit</th>
                    <th className="px-4 py-3">Clinician</th>
                    <th className="px-4 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filtered.map(({ row, insight }) => (
                    <tr key={row.id} onClick={() => onOpen(row.id)} className="hover:bg-slate-50 cursor-pointer">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <Avatar name={row.name} className="w-8 h-8 print:hidden" />
                          <div className="min-w-0">
                            <p className="font-semibold text-slate-900">{row.name}</p>
                            <p className="text-[11px] text-slate-500">{row.phone}{row.age && ` · ${row.age} years`}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs">
                        {insight.hasDates ? <span className="font-bold text-slate-800">{insight.gaWeeks}+{insight.gaDays}</span> : <span className="text-slate-400">—</span>}
                      </td>
                      <td className="px-4 py-3 text-xs">
                        {insight.nextVisit ? (
                          <>
                            <p className="font-semibold text-slate-800">Week {insight.nextVisit.week} · {relativeDayLabel(insight.nextVisit.date)}</p>
                            <p className="text-[11px] text-slate-500">{formatDual(insight.nextVisit.date)}</p>
                          </>
                        ) : <span className="text-slate-400">—</span>}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-700">{row.clinicians.map(c => c.name).join(', ') || <Badge tone="warning">Unassigned</Badge>}</td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-1">
                          {insight.needsFollowUp && <Badge tone="danger">Follow-up</Badge>}
                          {insight.isHighRisk && <Badge tone="warning">High risk</Badge>}
                          {row.is_active === false && <Badge>Deactivated</Badge>}
                          {!insight.needsFollowUp && !insight.isHighRisk && row.is_active !== false && <span className="text-[11px] text-slate-400">Normal</span>}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </>
      )}
    </div>
  );
}

// ── Clinicians ────────────────────────────────────────────────────────────────
function CliniciansView({ clinicians, entries, onOpen, onRegister }: {
  clinicians: AdminClinicianRow[];
  entries: PatientEntry[];
  onOpen: (id: number) => void;
  onRegister: () => void;
}) {
  const [search, setSearch] = useState('');
  const [facility, setFacility] = useState('');
  const inputCls = useInputClass();
  const facilities = [...new Set(clinicians.map(c => c.facility_name).filter(Boolean))] as string[];
  const followUpByClinician = useMemo(() => {
    const map = new Map<number, number>();
    for (const e of entries) {
      if (!e.insight.needsFollowUp) continue;
      for (const c of e.row.clinicians) map.set(c.id, (map.get(c.id) || 0) + 1);
    }
    return map;
  }, [entries]);

  const list = clinicians
    .filter(c => matchesSearch(search, c.name, c.phone, c.facility_name, c.specialty))
    .filter(c => !facility || c.facility_name === facility);

  if (clinicians.length === 0) {
    return <Card><EmptyState icon={Stethoscope} title="No clinicians registered yet" action={<Button icon={UserPlus} onClick={onRegister}>Register clinician</Button>} /></Card>;
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row gap-2">
        <div className="flex-1"><SearchInput value={search} onChange={setSearch} placeholder="Search by name, phone or facility..." /></div>
        {facilities.length > 1 && (
          <select className={cn(inputCls, 'sm:w-56')} value={facility} onChange={(e) => setFacility(e.target.value)} aria-label="Filter by facility">
            <option value="">All facilities</option>
            {facilities.map(f => <option key={f} value={f}>{f}</option>)}
          </select>
        )}
      </div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {list.map(c => {
          const fu = followUpByClinician.get(c.id) || 0;
          return (
            <button key={c.id} type="button" onClick={() => onOpen(c.id)} className="text-left">
              <Card className={cn('p-4 h-full hover:shadow-md hover:border-slate-300 transition-all', c.is_active === false && 'opacity-60')}>
                <div className="flex items-start gap-3">
                  <Avatar name={c.name} className="w-11 h-11" />
                  <div className="min-w-0 flex-1">
                    <p className="font-bold text-slate-900 truncate">{c.name}</p>
                    <p className="text-[11px] text-slate-500 truncate">{c.specialty || '—'}</p>
                    <p className="text-[11px] text-slate-500 truncate">{c.facility_name || '—'}</p>
                  </div>
                  {c.is_active === false && <Badge>Deactivated</Badge>}
                </div>
                <div className="grid grid-cols-2 gap-2 mt-3">
                  <div className="p-2.5 rounded-xl bg-slate-50 text-center">
                    <p className="text-lg font-extrabold text-slate-900 tabular-nums">{c.patient_count}</p>
                    <p className="text-[10px] text-slate-500">Patients</p>
                  </div>
                  <div className={cn('p-2.5 rounded-xl text-center', fu ? 'bg-red-50' : 'bg-slate-50')}>
                    <p className={cn('text-lg font-extrabold tabular-nums', fu ? 'text-red-600' : 'text-slate-900')}>{fu}</p>
                    <p className="text-[10px] text-slate-500">Need follow-up</p>
                  </div>
                </div>
              </Card>
            </button>
          );
        })}
      </div>
      {list.length === 0 && <Card><EmptyState icon={Stethoscope} title="No clinicians found" /></Card>}
    </div>
  );
}

function ClinicianSheet({ clinician, entries, onClose, onOpenPatient, onChanged }: {
  clinician: AdminClinicianRow | null;
  entries: PatientEntry[];
  onClose: () => void;
  onOpenPatient: (id: number) => void;
  onChanged: () => void;
}) {
  const patients = clinician ? entries.filter(e => e.row.clinicians.some(c => c.id === clinician.id)) : [];
  return (
    <Sheet
      open={clinician !== null}
      onClose={onClose}
      title={clinician?.name || ''}
      subtitle={clinician ? `${clinician.specialty || ''} · ${clinician.facility_name || ''}` : undefined}
    >
      {clinician && (
        <div className="space-y-4">
          <Card className="p-4 space-y-3">
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div><p className="text-slate-500">Phone</p><p className="font-semibold text-slate-800">{clinician.phone}</p></div>
              <div><p className="text-slate-500">ID number</p><p className="font-semibold text-slate-800">{clinician.id_number || '—'}</p></div>
              <div><p className="text-slate-500">Registered</p><p className="font-semibold text-slate-800">{clinician.created_at ? formatDual(new Date(clinician.created_at)) : '—'}</p></div>
              <div><p className="text-slate-500">Patients</p><p className="font-semibold text-slate-800">{clinician.patient_count}</p></div>
            </div>
            <a href={`tel:${clinician.phone}`} className="flex items-center justify-center gap-2 py-2.5 rounded-xl bg-emerald-600 text-white text-sm font-bold">
              <Phone className="w-4 h-4" /> Call
            </a>
          </Card>
          <Card>
            <CardHeader icon={Users} title={`Patients (${patients.length})`} />
            {patients.length === 0 ? (
              <EmptyState icon={Users} title="No assigned patients" hint="Assign patients under Registration → Assign." />
            ) : (
              <ul className="divide-y divide-slate-100">
                {patients.map(e => (
                  <li key={e.row.id}>
                    <button type="button" onClick={() => onOpenPatient(e.row.id)} className="w-full px-4 py-3 flex items-center gap-3 text-left hover:bg-slate-50">
                      <Avatar name={e.row.name} className="w-8 h-8" />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-slate-900 truncate">{e.row.name}</p>
                        <p className="text-[11px] text-slate-500">{e.insight.hasDates ? `${e.insight.gaWeeks} weeks` : 'No dates recorded'}</p>
                      </div>
                      {e.insight.needsFollowUp && <Badge tone="danger">Follow-up</Badge>}
                      <ChevronRight className="w-4 h-4 text-slate-300" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </Card>
          <AccountCard userId={clinician.id} name={clinician.name} phone={clinician.phone} isActive={clinician.is_active !== false} onChanged={onChanged} />
        </div>
      )}
    </Sheet>
  );
}

// ── Settings ──────────────────────────────────────────────────────────────────
function SettingsView({ currentUser, admins, holidays, onHolidaysChange, onUserUpdated, onChanged, onAddAdmin }: {
  currentUser: User;
  admins: AdminAccountRow[];
  holidays: CustomHoliday[];
  onHolidaysChange: (h: CustomHoliday[]) => void;
  onUserUpdated: (u: User) => void;
  onChanged: () => void;
  onAddAdmin: () => void;
}) {
  const [section, setSection] = useState<'holidays' | 'admins' | 'account' | 'system'>('holidays');
  return (
    <div className="space-y-4">
      <Segmented
        value={section}
        onChange={setSection}
        className="max-w-2xl"
        options={[
          { value: 'holidays', label: 'Holidays', icon: CalendarDays },
          { value: 'admins', label: 'Admins', icon: Shield },
          { value: 'account', label: 'My account', icon: UserCog },
          { value: 'system', label: 'System', icon: Settings2 }
        ]}
      />
      {section === 'holidays' && <HolidaySettings holidays={holidays} onHolidaysChange={onHolidaysChange} editable />}
      {section === 'admins' && <AdminsList currentUser={currentUser} admins={admins} onChanged={onChanged} onAdd={onAddAdmin} />}
      {section === 'account' && <AccountSettings user={currentUser} onUserUpdated={onUserUpdated} />}
      {section === 'system' && <div className="max-w-2xl"><SystemStatusCard /></div>}
    </div>
  );
}

function AdminsList({ currentUser, admins, onChanged, onAdd }: {
  currentUser: User; admins: AdminAccountRow[]; onChanged: () => void; onAdd: () => void;
}) {
  const [openId, setOpenId] = useState<number | null>(null);
  const open = admins.find(a => a.id === openId) || null;
  return (
    <div className="max-w-2xl space-y-3">
      <SectionTitle action={<Button size="sm" icon={UserPlus} onClick={onAdd}>Add admin</Button>}>
        System administrators ({admins.length})
      </SectionTitle>
      <Card>
        <ul className="divide-y divide-slate-100">
          {admins.map(a => (
            <li key={a.id} className="px-4 py-3 flex items-center gap-3">
              <Avatar name={a.name} className="w-9 h-9" />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-slate-900 truncate">{a.name} {a.id === currentUser.id && <span className="text-[11px] text-slate-400">(you)</span>}</p>
                <p className="text-[11px] text-slate-500">{a.phone}</p>
              </div>
              {a.is_active === false && <Badge>Deactivated</Badge>}
              {a.id !== currentUser.id && <Button variant="ghost" size="sm" onClick={() => setOpenId(a.id)}>Manage</Button>}
            </li>
          ))}
        </ul>
      </Card>
      <Sheet open={open !== null} onClose={() => setOpenId(null)} title={open?.name || ''} subtitle={open?.phone}>
        {open && <AccountCard userId={open.id} name={open.name} phone={open.phone} isActive={open.is_active !== false} onChanged={onChanged} />}
      </Sheet>
    </div>
  );
}
