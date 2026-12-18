import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle, Baby, Ban, CalendarClock, Edit3, KeyRound, MessageSquare, Phone, Save,
  Send, ShieldCheck, Stethoscope, Trash2, UserCheck, X
} from 'lucide-react';
import { api } from '../../api';
import type { AdminClinicianRow, AppointmentRecord, ReminderRecord } from '../../types';
import { EthiopianDatePicker } from '../EthiopianDatePicker';
import {
  MESSAGE_TEMPLATES, MESSAGE_TYPE_LABEL, MessageType, formatDual, getPatientInsight, relativeDayLabel
} from '../../lib/staff';
import { formatEC } from '../../lib/ethiopian-calendar';
import { cn } from '../../lib/utils';
import {
  Alert, Avatar, Badge, Button, Card, CardHeader, CredentialNotice, Field, LoadingBlock, Sheet,
  useInputClass, useStaffTheme, useToast
} from './ui';
import { VisitActions, VisitStateBadge } from './visits';

interface DetailData {
  patient: any;
  appointments: AppointmentRecord[];
  reminders: ReminderRecord[];
}

interface PatientDetailProps {
  patientId: number | null;
  onClose: () => void;
  onChanged: () => void;
  role: 'admin' | 'clinician';
  /** Admin only: clinicians for assignment, and this patient's current care team / account state. */
  clinicians?: AdminClinicianRow[];
  careTeam?: { id: number; name: string; facility?: string }[];
  isActive?: boolean;
}

export function PatientDetail({ patientId, onClose, onChanged, role, clinicians, careTeam, isActive }: PatientDetailProps) {
  const [data, setData] = useState<DetailData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!patientId) return;
    setLoading(true);
    setError(null);
    try {
      setData(await api.getPatientDetails(patientId));
    } catch (err: any) {
      setError(err.message || 'የታካሚውን መረጃ ማምጣት አልተቻለም');
    } finally {
      setLoading(false);
    }
  }, [patientId]);

  useEffect(() => {
    setData(null);
    load();
  }, [load]);

  const refresh = () => {
    load();
    onChanged();
  };

  const p = data?.patient;
  const insight = useMemo(() => (p ? getPatientInsight({ ...p, appointments: data!.appointments }) : null), [p, data]);

  return (
    <Sheet
      open={patientId !== null}
      onClose={onClose}
      wide
      title={p?.name || 'የታካሚ መረጃ'}
      subtitle={p ? <span className="inline-flex items-center gap-1.5">{p.phone}{p.id_number && <> · {p.id_number}</>}</span> : undefined}
    >
      {loading && !data ? (
        <LoadingBlock />
      ) : error ? (
        <Alert tone="danger">{error}</Alert>
      ) : p && insight && patientId ? (
        <div className="space-y-4">
          <SummaryCard patient={p} insight={insight} isActive={isActive} />
          <VisitsCard patientId={patientId} patientName={p.name} insight={insight} onChanged={refresh} />
          <ClinicalCard patientId={patientId} patient={p} onSaved={refresh} />
          <MessagesCard patientId={patientId} reminders={data!.reminders} onSent={refresh} />
          {role === 'admin' && clinicians && (
            <>
              <CareTeamCard patientId={patientId} clinicians={clinicians} careTeam={careTeam || []} onChanged={refresh} />
              <AccountCard userId={patientId} name={p.name} phone={p.phone} isActive={isActive !== false} onChanged={onChanged} />
            </>
          )}
        </div>
      ) : null}
    </Sheet>
  );
}

// ── Summary ───────────────────────────────────────────────────────────────────
function SummaryCard({ patient: p, insight, isActive }: { patient: any; insight: ReturnType<typeof getPatientInsight>; isActive?: boolean }) {
  const theme = useStaffTheme();
  return (
    <Card className="p-4 space-y-4">
      <div className="flex items-start gap-3">
        <Avatar name={p.name} className="w-12 h-12 text-sm" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            {insight.isHighRisk && <Badge tone="warning"><AlertTriangle className="w-3 h-3" /> ከፍተኛ ጥንቃቄ</Badge>}
            {insight.needsFollowUp && <Badge tone="danger">ክትትል ያስፈልጋል</Badge>}
            {isActive === false && <Badge tone="neutral"><Ban className="w-3 h-3" /> የታገደ አካውንት</Badge>}
            {!insight.hasDates && <Badge tone="neutral">የእርግዝና ቀን አልተመዘገበም</Badge>}
          </div>
          <p className="text-xs text-slate-500 mt-1.5">{p.age ? `${p.age} ዓመት` : 'እድሜ ያልተገለጸ'}{p.emergency_contact && <> · ተጠሪ፡ {p.emergency_contact}</>}</p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <a href={`tel:${p.phone}`} className="flex items-center justify-center gap-2 py-2.5 rounded-xl bg-emerald-600 text-white text-sm font-bold active:scale-[0.98]">
          <Phone className="w-4 h-4" /> ደውል
        </a>
        <a href={`sms:${p.phone}`} className="flex items-center justify-center gap-2 py-2.5 rounded-xl bg-white border border-slate-200 text-slate-700 text-sm font-bold active:scale-[0.98]">
          <MessageSquare className="w-4 h-4" /> SMS
        </a>
      </div>

      {insight.hasDates && (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          <div className={cn('p-3 rounded-xl', theme.soft)}>
            <p className="text-[10px] font-semibold text-slate-500">የእርግዝና እድሜ</p>
            <p className={cn('text-lg font-extrabold leading-tight', theme.textStrong)}>{insight.gaWeeks}<span className="text-xs font-bold"> ሳ. </span>{insight.gaDays}<span className="text-xs font-bold"> ቀ.</span></p>
          </div>
          <div className="p-3 rounded-xl bg-slate-100">
            <p className="text-[10px] font-semibold text-slate-500">የመውለጃ ቀን (EDD)</p>
            <p className="text-xs font-bold text-slate-800 leading-snug">{insight.edd ? formatDual(insight.edd) : '—'}</p>
          </div>
          <div className="p-3 rounded-xl bg-slate-100 col-span-2 sm:col-span-1">
            <p className="text-[10px] font-semibold text-slate-500">ቀጣይ ቀጠሮ</p>
            <p className="text-xs font-bold text-slate-800 leading-snug">
              {insight.nextVisit ? <>ሳምንት {insight.nextVisit.week} · {relativeDayLabel(insight.nextVisit.date)}</> : 'የቀረ ቀጠሮ የለም'}
            </p>
          </div>
        </div>
      )}

      {p.risk_notes && (
        <Alert tone="warning"><strong>ልዩ ክትትል፡</strong> {p.risk_notes}</Alert>
      )}
    </Card>
  );
}

// ── ANC visits ────────────────────────────────────────────────────────────────
function VisitsCard({ patientId, patientName, insight, onChanged }: {
  patientId: number; patientName: string; insight: ReturnType<typeof getPatientInsight>; onChanged: () => void;
}) {
  return (
    <Card>
      <CardHeader icon={CalendarClock} title="የANC ቀጠሮዎች" subtitle="በዓላትና ቅዳሜ/እሁድ ሲገጥሙ ቀኑ ወደ ቀጣዩ የስራ ቀን ይሸጋገራል" />
      {!insight.hasDates ? (
        <p className="p-4 text-xs text-slate-500">ቀጠሮዎችን ለማስላት የመጨረሻ የወር አበባ ቀን ወይም የእርግዝና ሳምንት ያስገቡ (ከታች «የህክምና መረጃ»)።</p>
      ) : (
        <ol className="divide-y divide-slate-100">
          {insight.visits.map(v => (
            <li key={v.week} className={cn('px-4 py-3 flex items-center gap-3', (v.state === 'today') && 'bg-amber-50/60')}>
              <span className="w-10 text-center shrink-0">
                <span className="block text-[10px] text-slate-400 font-semibold">ሳምንት</span>
                <span className="block text-base font-extrabold text-slate-800 leading-none">{v.week}</span>
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <VisitStateBadge visit={v} />
                  {v.isShifted && <Badge tone="info">ተሸጋግሯል</Badge>}
                </div>
                <p className="text-xs text-slate-700 mt-1">{formatDual(v.date, true)}</p>
                {v.record?.missed_reason && <p className="text-[11px] text-red-600 mt-0.5">ምክንያት፡ {v.record.missed_reason}</p>}
              </div>
              <VisitActions patientId={patientId} patientName={patientName} visit={v} onChanged={onChanged} compact />
            </li>
          ))}
        </ol>
      )}
    </Card>
  );
}

// ── Clinical info ─────────────────────────────────────────────────────────────
function ClinicalCard({ patientId, patient: p, onSaved }: { patientId: number; patient: any; onSaved: () => void }) {
  const toast = useToast();
  const inputCls = useInputClass();
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [bloodType, setBloodType] = useState(p.blood_type || '');
  const [rh, setRh] = useState(p.rh_factor || '');
  const [risk, setRisk] = useState(p.risk_notes || '');
  const [emergency, setEmergency] = useState(p.emergency_contact || '');
  const [lnmp, setLnmp] = useState<string>(p.lnmp || '');

  useEffect(() => {
    setBloodType(p.blood_type || '');
    setRh(p.rh_factor || '');
    setRisk(p.risk_notes || '');
    setEmergency(p.emergency_contact || '');
    setLnmp(p.lnmp || '');
  }, [p]);

  const save = async () => {
    setSaving(true);
    try {
      await api.updatePatientProfile(patientId, {
        blood_type: bloodType,
        rh_factor: rh,
        risk_notes: risk,
        emergency_contact: emergency,
        ...(lnmp && lnmp !== p.lnmp ? { lnmp, calculation_method: 'lnmp' } : {})
      });
      toast('መረጃው ተቀምጧል');
      setEditing(false);
      onSaved();
    } catch (err: any) {
      toast(err.message || 'መረጃውን ማዘመን አልተቻለም', 'danger');
    } finally {
      setSaving(false);
    }
  };

  const row = (label: string, value: React.ReactNode) => (
    <div className="flex items-start justify-between gap-3 py-2">
      <dt className="text-xs text-slate-500">{label}</dt>
      <dd className="text-xs font-semibold text-slate-800 text-right">{value || '—'}</dd>
    </div>
  );

  return (
    <Card>
      <CardHeader
        icon={Baby}
        title="የህክምና መረጃ"
        action={
          <Button variant="ghost" size="sm" icon={editing ? X : Edit3} onClick={() => setEditing(!editing)}>
            {editing ? 'ሰርዝ' : 'አሻሽል'}
          </Button>
        }
      />
      <div className="p-4">
        {editing ? (
          <div className="space-y-3">
            <EthiopianDatePicker label="የመጨረሻ የወር አበባ (LNMP)" value={lnmp || new Date().toISOString()} onChange={setLnmp} />
            {p.calculation_method === 'ga' && (
              <p className="text-[11px] text-slate-500">ማሳሰቢያ፡ የወር አበባ ቀን ከቀየሩ ቀጠሮዎች ከአልትራሳውንድ (GA) ይልቅ በዚህ ቀን ይሰላሉ።</p>
            )}
            <div className="grid grid-cols-2 gap-3">
              <Field label="የደም አይነት">
                <select className={inputCls} value={bloodType} onChange={(e) => setBloodType(e.target.value)}>
                  <option value="">ያልታወቀ</option>
                  {['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'].map(b => <option key={b} value={b}>{b}</option>)}
                </select>
              </Field>
              <Field label="Rh Factor">
                <select className={inputCls} value={rh} onChange={(e) => setRh(e.target.value)}>
                  <option value="">ያልታወቀ</option>
                  <option value="+">ፖዘቲቭ (+)</option>
                  <option value="-">ኔጌቲቭ (-)</option>
                </select>
              </Field>
            </div>
            <Field label="የአደጋ ጊዜ ተጠሪ">
              <input className={inputCls} value={emergency} onChange={(e) => setEmergency(e.target.value)} />
            </Field>
            <Field label="የጥንቃቄ ማስታወሻ">
              <textarea className={inputCls} rows={3} value={risk} onChange={(e) => setRisk(e.target.value)} />
            </Field>
            <Button icon={Save} className="w-full" disabled={saving} onClick={save}>{saving ? 'በማስቀመጥ ላይ...' : 'ለውጦቹን አስቀምጥ'}</Button>
          </div>
        ) : (
          <dl className="divide-y divide-slate-100">
            {row('የመጨረሻ የወር አበባ', p.lnmp ? formatEC(new Date(p.lnmp)) : null)}
            {row('የቀን አቆጣጠር ዘዴ', p.calculation_method === 'ga' ? `አልትራሳውንድ (${p.ga_weeks ?? '?'} ሳ. ${p.ga_days ?? 0} ቀ.)` : 'LNMP')}
            {row('የደም አይነት', p.blood_type ? `${p.blood_type}${p.rh_factor && !p.blood_type.includes(p.rh_factor) ? ` (Rh ${p.rh_factor})` : ''}` : null)}
            {row('የአደጋ ጊዜ ተጠሪ', p.emergency_contact)}
            {row('የጥንቃቄ ማስታወሻ', p.risk_notes)}
          </dl>
        )}
      </div>
    </Card>
  );
}

// ── Messages ──────────────────────────────────────────────────────────────────
function MessagesCard({ patientId, reminders, onSent }: { patientId: number; reminders: ReminderRecord[]; onSent: () => void }) {
  const toast = useToast();
  const inputCls = useInputClass();
  const [title, setTitle] = useState(MESSAGE_TEMPLATES[0].title);
  const [message, setMessage] = useState('');
  const [type, setType] = useState<MessageType>('appointment');
  const [sending, setSending] = useState(false);

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!message.trim() || !title.trim()) return;
    setSending(true);
    try {
      await api.sendReminder(patientId, { title: title.trim(), message: message.trim(), reminder_type: type });
      toast('መልዕክቱ ተልኳል');
      setMessage('');
      onSent();
    } catch (err: any) {
      toast(err.message || 'መልዕክት መላክ አልተቻለም', 'danger');
    } finally {
      setSending(false);
    }
  };

  return (
    <Card>
      <CardHeader icon={Send} title="መልዕክት ላክ" subtitle="ታካሚዋ በመተግበሪያው ውስጥ ታየዋለች" />
      <form onSubmit={send} className="p-4 space-y-3">
        <div className="flex gap-2 overflow-x-auto md:overflow-visible md:flex-wrap no-scrollbar -mx-1 px-1">
          {MESSAGE_TEMPLATES.map(t => (
            <button
              key={t.key}
              type="button"
              onClick={() => { setTitle(t.title); setMessage(t.message); setType(t.type); }}
              className="shrink-0 px-3 py-1.5 rounded-full border border-slate-200 bg-white text-xs font-semibold text-slate-600 hover:border-slate-300"
            >
              {t.label}
            </button>
          ))}
        </div>
        <input className={inputCls} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="ርዕስ" required />
        <textarea className={inputCls} rows={3} value={message} onChange={(e) => setMessage(e.target.value)} placeholder="መልዕክትዎን እዚህ ይጻፉ..." required />
        <Button type="submit" icon={Send} className="w-full" disabled={sending || !message.trim()}>{sending ? 'በመላክ ላይ...' : 'ላክ'}</Button>
      </form>
      {reminders.length > 0 && (
        <div className="border-t border-slate-100 px-4 py-3 space-y-2 max-h-72 overflow-y-auto">
          <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">የተላኩ ({reminders.length})</p>
          {reminders.map(r => (
            <div key={r.id} className="p-3 rounded-xl bg-slate-50 border border-slate-100">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-800 truncate">{r.title}</span>
                <span className="text-[10px] text-slate-400 shrink-0">{formatEC(new Date(r.created_at))}</span>
              </div>
              <p className="text-xs text-slate-600 mt-0.5 whitespace-pre-line">{r.message}</p>
              <div className="flex items-center gap-1.5 mt-1.5">
                <Badge>{MESSAGE_TYPE_LABEL[(r.reminder_type as MessageType)] || r.reminder_type}</Badge>
                {r.clinician_name && <span className="text-[10px] text-slate-400">· {r.clinician_name}</span>}
                <span className="text-[10px] text-slate-400 ml-auto">{r.is_read ? 'ታይቷል' : 'ገና አልታየም'}</span>
              </div>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}

// ── Admin: care team ──────────────────────────────────────────────────────────
function CareTeamCard({ patientId, clinicians, careTeam, onChanged }: {
  patientId: number;
  clinicians: AdminClinicianRow[];
  careTeam: { id: number; name: string; facility?: string }[];
  onChanged: () => void;
}) {
  const toast = useToast();
  const inputCls = useInputClass();
  const [selected, setSelected] = useState('');
  const [busy, setBusy] = useState(false);

  const assign = async (move: boolean) => {
    if (!selected) return;
    setBusy(true);
    try {
      await api.assignPatient(patientId, Number(selected), move);
      toast(move ? 'ታካሚዋ ወደ አዲሱ ባለሙያ ተዛውራለች' : 'ባለሙያው ተመድቧል');
      setSelected('');
      onChanged();
    } catch (err: any) {
      toast(err.message || 'መመደብ አልተቻለም', 'danger');
    } finally {
      setBusy(false);
    }
  };

  const remove = async (clinicianId: number, name: string) => {
    if (!window.confirm(`${name}ን ከዚህ ታካሚ ክትትል ማንሳት ይፈልጋሉ?`)) return;
    setBusy(true);
    try {
      await api.unassignPatient(clinicianId, patientId);
      toast('ከክትትል ዝርዝሩ ተነስቷል');
      onChanged();
    } catch (err: any) {
      toast(err.message || 'ማንሳት አልተቻለም', 'danger');
    } finally {
      setBusy(false);
    }
  };

  const available = clinicians.filter(c => c.is_active !== false && !careTeam.some(t => t.id === c.id));

  return (
    <Card>
      <CardHeader icon={Stethoscope} title="የሚከታተሉ ባለሙያዎች" />
      <div className="p-4 space-y-3">
        {careTeam.length === 0 ? (
          <Alert tone="warning">ይህች ታካሚ ገና ለባለሙያ አልተመደበችም።</Alert>
        ) : (
          <ul className="space-y-2">
            {careTeam.map(c => (
              <li key={c.id} className="flex items-center gap-3 p-2.5 rounded-xl bg-slate-50 border border-slate-100">
                <Avatar name={c.name} className="w-8 h-8" />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-slate-800 truncate">{c.name}</p>
                  {c.facility && <p className="text-[11px] text-slate-500 truncate">{c.facility}</p>}
                </div>
                <button type="button" disabled={busy} onClick={() => remove(c.id, c.name)} className="p-2 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50" aria-label="Remove">
                  <Trash2 className="w-4 h-4" />
                </button>
              </li>
            ))}
          </ul>
        )}
        {available.length > 0 && (
          <div className="space-y-2">
            <select className={inputCls} value={selected} onChange={(e) => setSelected(e.target.value)}>
              <option value="">ባለሙያ ይምረጡ...</option>
              {available.map(c => <option key={c.id} value={c.id}>{c.name} · {c.facility_name || ''} ({c.patient_count})</option>)}
            </select>
            <div className="grid grid-cols-2 gap-2">
              <Button variant="secondary" icon={UserCheck} disabled={!selected || busy} onClick={() => assign(false)}>ጨምር</Button>
              <Button disabled={!selected || busy || careTeam.length === 0} onClick={() => assign(true)} title="ከአሁኑ ባለሙያ አንስተህ ወደዚህ አዛውር">አዛውር</Button>
            </div>
            <p className="text-[11px] text-slate-500">«አዛውር» ከአሁኑ ባለሙያ(ዎች) ያነሳና ለተመረጠው ብቻ ይመድባል።</p>
          </div>
        )}
      </div>
    </Card>
  );
}

// ── Admin: account ────────────────────────────────────────────────────────────
export function AccountCard({ userId, name, phone, isActive, onChanged }: {
  userId: number; name: string; phone: string; isActive: boolean; onChanged: () => void;
}) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [active, setActive] = useState(isActive);
  const [newPassword, setNewPassword] = useState<string | null>(null);

  useEffect(() => setActive(isActive), [isActive]);

  const reset = async () => {
    if (!window.confirm(`የ${name}ን የይለፍ ቃል ዳግም ማስጀመር ይፈልጋሉ? የቀድሞው የይለፍ ቃል አይሰራም።`)) return;
    setBusy(true);
    try {
      const res = await api.resetUserPassword(userId);
      setNewPassword(res.tempPassword || null);
    } catch (err: any) {
      toast(err.message || 'ዳግም ማስጀመር አልተቻለም', 'danger');
    } finally {
      setBusy(false);
    }
  };

  const toggle = async () => {
    const next = !active;
    if (!next && !window.confirm(`${name} ወደ ሲስተሙ መግባት አይችሉም። ማገድ ይፈልጋሉ?`)) return;
    setBusy(true);
    try {
      await api.setUserActive(userId, next);
      setActive(next);
      toast(next ? 'አካውንቱ ተከፍቷል' : 'አካውንቱ ታግዷል');
      onChanged();
    } catch (err: any) {
      toast(err.message || 'መቀየር አልተቻለም', 'danger');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card>
      <CardHeader icon={ShieldCheck} title="አካውንት" subtitle={active ? 'ንቁ' : 'የታገደ'} />
      <div className="p-4 space-y-3">
        {newPassword && <CredentialNotice name={name} phone={phone} password={newPassword} onDone={() => setNewPassword(null)} />}
        <div className="grid grid-cols-2 gap-2">
          <Button variant="secondary" icon={KeyRound} disabled={busy} onClick={reset}>የይለፍ ቃል ዳግም አስጀምር</Button>
          <Button variant={active ? 'secondary' : 'primary'} icon={active ? Ban : UserCheck} disabled={busy} onClick={toggle}
            className={active ? 'text-red-600 border-red-200 hover:bg-red-50' : ''}>
            {active ? 'አግድ' : 'ክፈት'}
          </Button>
        </div>
      </div>
    </Card>
  );
}
