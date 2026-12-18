import React, { useEffect, useState } from 'react';
import { Database, KeyRound, Save, UserCog } from 'lucide-react';
import { api } from '../../api';
import type { User } from '../../types';
import { Alert, Badge, Button, Card, CardHeader, Field, useInputClass, useToast } from './ui';

/** "My account": display details and password change, for any staff role. */
export function AccountSettings({ user, onUserUpdated }: { user: User; onUserUpdated: (u: User) => void }) {
  const toast = useToast();
  const inputCls = useInputClass();
  const [name, setName] = useState(user.name);
  const [specialty, setSpecialty] = useState(user.specialty || '');
  const [facility, setFacility] = useState(user.facility_name || '');
  const [savingProfile, setSavingProfile] = useState(false);

  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [pwError, setPwError] = useState<string | null>(null);
  const [savingPw, setSavingPw] = useState(false);

  const saveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const res = await api.updateMyStaffProfile({ name: name.trim(), specialty: specialty.trim(), facility_name: facility.trim() });
      onUserUpdated(res.user);
      toast('መረጃዎ ተቀምጧል');
    } catch (err: any) {
      toast(err.message || 'ማስቀመጥ አልተቻለም', 'danger');
    } finally {
      setSavingProfile(false);
    }
  };

  const changePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwError(null);
    if (next.length < 6) return setPwError('አዲሱ የይለፍ ቃል ቢያንስ 6 ፊደል መሆን አለበት');
    if (next !== confirm) return setPwError('አዲሱ የይለፍ ቃል እና ማረጋገጫው አይመሳሰሉም');
    setSavingPw(true);
    try {
      await api.changePassword(current, next);
      setCurrent(''); setNext(''); setConfirm('');
      toast('የይለፍ ቃልዎ ተቀይሯል');
    } catch (err: any) {
      setPwError(err.message || 'መቀየር አልተቻለም');
    } finally {
      setSavingPw(false);
    }
  };

  return (
    <div className="grid gap-4 lg:grid-cols-2 items-start">
      <Card>
        <CardHeader icon={UserCog} title="የእኔ መረጃ" subtitle={user.phone} />
        <form onSubmit={saveProfile} className="p-4 space-y-3">
          <Field label="ሙሉ ስም" required>
            <input className={inputCls} required value={name} onChange={(e) => setName(e.target.value)} />
          </Field>
          {user.role === 'clinician' && (
            <>
              <Field label="የሙያ ዘርፍ">
                <input className={inputCls} value={specialty} onChange={(e) => setSpecialty(e.target.value)} placeholder="Midwife, Health Officer..." />
              </Field>
              <Field label="የጤና ተቋም">
                <input className={inputCls} value={facility} onChange={(e) => setFacility(e.target.value)} />
              </Field>
            </>
          )}
          <Button type="submit" icon={Save} disabled={savingProfile} className="w-full">{savingProfile ? 'በማስቀመጥ ላይ...' : 'አስቀምጥ'}</Button>
        </form>
      </Card>

      <Card>
        <CardHeader icon={KeyRound} title="የይለፍ ቃል ቀይር" />
        <form onSubmit={changePassword} className="p-4 space-y-3">
          {pwError && <Alert tone="danger">{pwError}</Alert>}
          <Field label="የአሁኑ የይለፍ ቃል" required>
            <input className={inputCls} type="password" required value={current} onChange={(e) => setCurrent(e.target.value)} autoComplete="current-password" />
          </Field>
          <Field label="አዲስ የይለፍ ቃል" required hint="ቢያንስ 6 ፊደል">
            <input className={inputCls} type="password" required value={next} onChange={(e) => setNext(e.target.value)} autoComplete="new-password" />
          </Field>
          <Field label="አዲሱን ይድገሙ" required>
            <input className={inputCls} type="password" required value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="new-password" />
          </Field>
          <Button type="submit" icon={KeyRound} disabled={savingPw} className="w-full">{savingPw ? 'በመቀየር ላይ...' : 'ቀይር'}</Button>
        </form>
      </Card>
    </div>
  );
}

/** Whether data is stored in PostgreSQL or only in server memory (lost on restart). */
export function SystemStatusCard() {
  const [health, setHealth] = useState<{ postgresConnected: boolean; postgresError?: string | null; timestamp: string } | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    api.getHealth().then(setHealth).catch(() => setFailed(true));
  }, []);

  return (
    <Card>
      <CardHeader
        icon={Database}
        title="የሲስተም ሁኔታ"
        action={health ? (health.postgresConnected ? <Badge tone="success">PostgreSQL ተገናኝቷል</Badge> : <Badge tone="warning">ጊዜያዊ ማከማቻ</Badge>) : undefined}
      />
      <div className="p-4 text-xs text-slate-600 space-y-2">
        {failed && <Alert tone="danger">አገልጋዩን ማግኘት አልተቻለም።</Alert>}
        {health && !health.postgresConnected && (
          <Alert tone="warning">
            ዳታቤዝ አልተገናኘም፤ መረጃዎች በአገልጋዩ ጊዜያዊ ማህደረ ትውስታ ውስጥ ናቸው እና አገልጋዩ ሲነሳ ይጠፋሉ። የ PG ቅንብሮችን በ .env ፋይል ውስጥ ያረጋግጡ።
            {health.postgresError && <span className="block mt-1 font-mono text-[10px] opacity-80 break-all">{health.postgresError}</span>}
          </Alert>
        )}
        {health?.postgresConnected && <p>ሁሉም መረጃዎች በዳታቤዝ ውስጥ በቋሚነት ይቀመጣሉ።</p>}
        {health && <p className="text-slate-400">የመጨረሻ ፍተሻ፡ {new Date(health.timestamp).toLocaleString()}</p>}
      </div>
    </Card>
  );
}
