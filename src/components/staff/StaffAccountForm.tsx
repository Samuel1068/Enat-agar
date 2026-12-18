import React, { useState } from 'react';
import { UserPlus } from 'lucide-react';
import { PHONE_PATTERN } from './PatientForm';
import { Alert, Button, CredentialNotice, Field, useInputClass } from './ui';

const SPECIALTIES = ['Midwife', 'Senior Midwife Specialist', 'Health Officer', 'Nurse', 'General Practitioner', 'Obstetrician / Gynecologist'];

/** Create a clinician or admin account (admin portal → Registration). */
export function StaffAccountForm({ kind, facilities, onSubmit }: {
  kind: 'clinician' | 'admin';
  facilities: string[];
  onSubmit: (payload: { name: string; phone: string; id_number?: string; password?: string; specialty?: string; facility_name?: string }) => Promise<{ tempPassword?: string }>;
}) {
  const inputCls = useInputClass();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [idNumber, setIdNumber] = useState('');
  const [specialty, setSpecialty] = useState('Midwife');
  const [facility, setFacility] = useState(facilities[0] || '');
  const [password, setPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState<{ name: string; phone: string; password: string } | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!PHONE_PATTERN.test(phone.trim())) return setError('ትክክለኛ ስልክ ቁጥር ያስገቡ (ለምሳሌ 0911234567)');
    if (password && password.length < 6) return setError('የይለፍ ቃል ቢያንስ 6 ፊደል መሆን አለበት');
    setSaving(true);
    try {
      const res = await onSubmit({
        name: name.trim(),
        phone: phone.trim(),
        id_number: idNumber.trim() || undefined,
        password: password || undefined,
        ...(kind === 'clinician' ? { specialty: specialty.trim(), facility_name: facility.trim() } : {})
      });
      setCreated({ name: name.trim(), phone: phone.trim(), password: res.tempPassword || password });
    } catch (err: any) {
      setError(err.message || 'አካውንቱን መፍጠር አልተቻለም');
    } finally {
      setSaving(false);
    }
  };

  if (created) {
    return (
      <CredentialNotice
        name={created.name}
        phone={created.phone}
        password={created.password}
        onDone={() => { setCreated(null); setName(''); setPhone(''); setIdNumber(''); setPassword(''); }}
      />
    );
  }

  return (
    <form onSubmit={submit} className="space-y-3">
      {error && <Alert tone="danger">{error}</Alert>}
      {kind === 'admin' && (
        <Alert tone="warning">አስተዳዳሪዎች ሁሉንም ታካሚዎች ማየት፣ አካውንቶችን ማገድ እና የይለፍ ቃል ዳግም ማስጀመር ይችላሉ። ለታመኑ ሰዎች ብቻ ይስጡ።</Alert>
      )}
      <Field label="ሙሉ ስም" required>
        <input className={inputCls} required value={name} onChange={(e) => setName(e.target.value)} placeholder={kind === 'clinician' ? 'ለምሳሌ፡ ሲስተር ሐና ታደሰ' : 'ሙሉ ስም'} />
      </Field>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <Field label="ስልክ ቁጥር" required hint="ለመግቢያ ያገለግላል">
          <input className={inputCls} required type="tel" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="09..." />
        </Field>
        <Field label="የሰራተኛ መለያ ቁጥር">
          <input className={inputCls} value={idNumber} onChange={(e) => setIdNumber(e.target.value)} placeholder="አማራጭ" />
        </Field>
      </div>
      {kind === 'clinician' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Field label="የሙያ ዘርፍ">
            <input className={inputCls} list="specialty-options" value={specialty} onChange={(e) => setSpecialty(e.target.value)} />
            <datalist id="specialty-options">{SPECIALTIES.map(s => <option key={s} value={s} />)}</datalist>
          </Field>
          <Field label="የጤና ተቋም">
            <input className={inputCls} list="facility-options" value={facility} onChange={(e) => setFacility(e.target.value)} placeholder="ለምሳሌ፡ ካዛንቺስ ጤና ጣቢያ" />
            <datalist id="facility-options">{facilities.map(f => <option key={f} value={f} />)}</datalist>
          </Field>
        </div>
      )}
      <Field label="የይለፍ ቃል" hint="ባዶ ከተተወ ጊዜያዊ የይለፍ ቃል ይፈጠራል">
        <input className={inputCls} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="በራስ-ሰር ይፈጠር" autoComplete="new-password" />
      </Field>
      <Button type="submit" size="lg" icon={UserPlus} disabled={saving} className="w-full">
        {saving ? 'በመፍጠር ላይ...' : kind === 'clinician' ? 'የባለሙያ አካውንት ፍጠር' : 'የአስተዳዳሪ አካውንት ፍጠር'}
      </Button>
    </form>
  );
}
