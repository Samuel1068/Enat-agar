import React, { useMemo, useState } from 'react';
import { CalendarDays, UserPlus } from 'lucide-react';
import { addDays } from 'date-fns';
import type { NewPatientPayload } from '../../api';
import type { AdminClinicianRow } from '../../types';
import { EthiopianDatePicker } from '../EthiopianDatePicker';
import { formatDual, getPatientInsight } from '../../lib/staff';
import { Alert, Button, CredentialNotice, Field, Segmented, useInputClass } from './ui';

const BLOOD_TYPES = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];

export const PHONE_PATTERN = /^\+?\d[\d\s-]{7,15}$/;

interface Created { name: string; phone: string; password?: string }

/**
 * Patient registration used by both portals.
 * Admins may pick the clinician; clinicians always register onto their own list.
 */
export function PatientForm({ clinicians, onSubmit, submitLabel = 'Register patient' }: {
  clinicians?: AdminClinicianRow[];
  onSubmit: (payload: NewPatientPayload & { clinician_id?: number }) => Promise<{ tempPassword?: string }>;
  submitLabel?: string;
}) {
  const inputCls = useInputClass();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [age, setAge] = useState('');
  const [idNumber, setIdNumber] = useState('');
  const [password, setPassword] = useState('');
  const [method, setMethod] = useState<'lnmp' | 'ga'>('lnmp');
  const [lnmp, setLnmp] = useState(() => addDays(new Date(), -8 * 7).toISOString());
  const [gaWeeks, setGaWeeks] = useState('');
  const [gaDays, setGaDays] = useState('0');
  const [gaDate, setGaDate] = useState(() => new Date().toISOString());
  const [bloodType, setBloodType] = useState('');
  const [rh, setRh] = useState('');
  const [emergency, setEmergency] = useState('');
  const [riskNotes, setRiskNotes] = useState('');
  const [clinicianId, setClinicianId] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState<Created | null>(null);

  const preview = useMemo(() => {
    const row = method === 'lnmp'
      ? { name, lnmp, calculation_method: 'lnmp' as const }
      : { name, calculation_method: 'ga' as const, ga_weeks: Number(gaWeeks), ga_days: Number(gaDays || 0), ga_known_date: gaDate };
    if (method === 'ga' && gaWeeks === '') return null;
    return getPatientInsight(row);
  }, [method, lnmp, gaWeeks, gaDays, gaDate, name]);

  const reset = () => {
    setName(''); setPhone(''); setAge(''); setIdNumber(''); setPassword('');
    setGaWeeks(''); setGaDays('0'); setBloodType(''); setRh(''); setEmergency(''); setRiskNotes('');
    setClinicianId(''); setCreated(null); setError(null);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!PHONE_PATTERN.test(phone.trim())) {
      setError('Enter a valid phone number (e.g. 0911234567)');
      return;
    }
    if (password && password.length < 6) {
      setError('The password must be at least 6 characters');
      return;
    }
    if (method === 'ga') {
      const w = Number(gaWeeks);
      if (!gaWeeks || isNaN(w) || w < 1 || w > 42) {
        setError('Gestational week must be between 1 and 42');
        return;
      }
    }
    setSaving(true);
    try {
      const payload: NewPatientPayload & { clinician_id?: number } = {
        name: name.trim(),
        phone: phone.trim(),
        age: age || undefined,
        id_number: idNumber.trim() || undefined,
        password: password || undefined,
        calculation_method: method,
        blood_type: bloodType || undefined,
        rh_factor: rh || undefined,
        emergency_contact: emergency.trim() || undefined,
        risk_notes: riskNotes.trim() || undefined,
        clinician_id: clinicianId ? Number(clinicianId) : undefined
      };
      if (method === 'lnmp') {
        payload.lnmp = lnmp;
      } else {
        payload.ga_weeks = Number(gaWeeks);
        payload.ga_days = Number(gaDays || 0);
        payload.ga_known_date = gaDate;
      }
      const res = await onSubmit(payload);
      setCreated({ name: payload.name, phone: payload.phone, password: res.tempPassword || password });
    } catch (err: any) {
      setError(err.message || 'Could not register the patient');
    } finally {
      setSaving(false);
    }
  };

  if (created) {
    return created.password ? (
      <CredentialNotice name={created.name} phone={created.phone} password={created.password} onDone={reset} />
    ) : (
      <div className="space-y-3">
        <Alert tone="success">{created.name} has been registered.</Alert>
        <Button onClick={reset}>Register another patient</Button>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-5">
      {error && <Alert tone="danger">{error}</Alert>}

      <fieldset className="space-y-3">
        <legend className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Personal details</legend>
        <Field label="Full name" required>
          <input className={inputCls} required value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Tsion Tesfaye" autoComplete="off" />
        </Field>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Field label="Phone number" required>
            <input className={inputCls} required type="tel" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="09..." autoComplete="off" />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Age">
              <input className={inputCls} type="number" inputMode="numeric" min={10} max={60} value={age} onChange={(e) => setAge(e.target.value)} placeholder="24" />
            </Field>
            <Field label="ID number (MRN)">
              <input className={inputCls} value={idNumber} onChange={(e) => setIdNumber(e.target.value)} placeholder="Optional" />
            </Field>
          </div>
        </div>
        <Field label="Emergency contact" hint="Name and phone (optional)">
          <input className={inputCls} value={emergency} onChange={(e) => setEmergency(e.target.value)} placeholder="e.g. Husband — 0912..." />
        </Field>
      </fieldset>

      <fieldset className="space-y-3">
        <legend className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Pregnancy dating</legend>
        <Segmented
          value={method}
          onChange={setMethod}
          options={[
            { value: 'lnmp', label: 'Last menstrual period (LNMP)' },
            { value: 'ga', label: 'Ultrasound (GA)' }
          ]}
        />
        {method === 'lnmp' ? (
          <EthiopianDatePicker english label="LNMP date" value={lnmp} onChange={setLnmp} />
        ) : (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <Field label="Weeks" required>
                <input className={inputCls} type="number" inputMode="numeric" min={1} max={42} value={gaWeeks} onChange={(e) => setGaWeeks(e.target.value)} placeholder="16" />
              </Field>
              <Field label="Days">
                <input className={inputCls} type="number" inputMode="numeric" min={0} max={6} value={gaDays} onChange={(e) => setGaDays(e.target.value)} />
              </Field>
            </div>
            <EthiopianDatePicker english label="Date measured" value={gaDate} onChange={setGaDate} />
          </div>
        )}
        {preview?.hasDates && (
          <div className="p-3 rounded-xl bg-slate-100 text-xs text-slate-700 flex items-start gap-2">
            <CalendarDays className="w-4 h-4 shrink-0 mt-px text-slate-500" />
            <div>
              Today: <strong>{preview.gaWeeks} weeks {preview.gaDays} days</strong>
              {preview.edd && <> · Due date <strong>{formatDual(preview.edd)}</strong></>}
              {preview.nextVisit && <><br />Next visit: week {preview.nextVisit.week} — {formatDual(preview.nextVisit.date, true)}</>}
              {preview.gaWeeks >= 43 && <><br /><span className="text-red-600 font-semibold">This is more than 42 weeks; please check the date.</span></>}
            </div>
          </div>
        )}
      </fieldset>

      <fieldset className="space-y-3">
        <legend className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Clinical details</legend>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Blood group">
            <select className={inputCls} value={bloodType} onChange={(e) => setBloodType(e.target.value)}>
              <option value="">Unknown</option>
              {BLOOD_TYPES.map(b => <option key={b} value={b}>{b}</option>)}
            </select>
          </Field>
          <Field label="Rh Factor">
            <select className={inputCls} value={rh} onChange={(e) => setRh(e.target.value)}>
              <option value="">Unknown</option>
              <option value="+">Positive (+)</option>
              <option value="-">Negative (-)</option>
            </select>
          </Field>
        </div>
        <Field label="Risk notes" hint="Filling this in marks the mother as high risk">
          <textarea className={inputCls} rows={2} value={riskNotes} onChange={(e) => setRiskNotes(e.target.value)} placeholder="Allergies, hypertension, diabetes, previous C-section..." />
        </Field>
      </fieldset>

      <fieldset className="space-y-3">
        <legend className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Account</legend>
        {clinicians && (
          <Field label="Assigned clinician" hint="Can also be assigned later">
            <select className={inputCls} value={clinicianId} onChange={(e) => setClinicianId(e.target.value)}>
              <option value="">— Not assigned yet —</option>
              {clinicians.filter(c => c.is_active !== false).map(c => (
                <option key={c.id} value={c.id}>{c.name} · {c.facility_name || ''} ({c.patient_count})</option>
              ))}
            </select>
          </Field>
        )}
        <Field label="Password" hint="Leave blank to generate a temporary password">
          <input className={inputCls} type="text" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Generate automatically" autoComplete="new-password" />
        </Field>
      </fieldset>

      <Button type="submit" size="lg" icon={UserPlus} disabled={saving} className="w-full">
        {saving ? 'Registering...' : submitLabel}
      </Button>
    </form>
  );
}
