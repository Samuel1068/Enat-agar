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
      toast('Your details were saved');
    } catch (err: any) {
      toast(err.message || 'Could not save', 'danger');
    } finally {
      setSavingProfile(false);
    }
  };

  const changePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwError(null);
    if (next.length < 6) return setPwError('The new password must be at least 6 characters');
    if (next !== confirm) return setPwError('The new password and confirmation do not match');
    setSavingPw(true);
    try {
      await api.changePassword(current, next);
      setCurrent(''); setNext(''); setConfirm('');
      toast('Your password was changed');
    } catch (err: any) {
      setPwError(err.message || 'Could not change the password');
    } finally {
      setSavingPw(false);
    }
  };

  return (
    <div className="grid gap-4 lg:grid-cols-2 items-start">
      <Card>
        <CardHeader icon={UserCog} title="My details" subtitle={user.phone} />
        <form onSubmit={saveProfile} className="p-4 space-y-3">
          <Field label="Full name" required>
            <input className={inputCls} required value={name} onChange={(e) => setName(e.target.value)} />
          </Field>
          {user.role === 'clinician' && (
            <>
              <Field label="Specialty">
                <input className={inputCls} value={specialty} onChange={(e) => setSpecialty(e.target.value)} placeholder="Midwife, Health Officer..." />
              </Field>
              <Field label="Health facility">
                <input className={inputCls} value={facility} onChange={(e) => setFacility(e.target.value)} />
              </Field>
            </>
          )}
          <Button type="submit" icon={Save} disabled={savingProfile} className="w-full">{savingProfile ? 'Saving...' : 'Save'}</Button>
        </form>
      </Card>

      <Card>
        <CardHeader icon={KeyRound} title="Change password" />
        <form onSubmit={changePassword} className="p-4 space-y-3">
          {pwError && <Alert tone="danger">{pwError}</Alert>}
          <Field label="Current password" required>
            <input className={inputCls} type="password" required value={current} onChange={(e) => setCurrent(e.target.value)} autoComplete="current-password" />
          </Field>
          <Field label="New password" required hint="At least 6 characters">
            <input className={inputCls} type="password" required value={next} onChange={(e) => setNext(e.target.value)} autoComplete="new-password" />
          </Field>
          <Field label="Repeat new password" required>
            <input className={inputCls} type="password" required value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="new-password" />
          </Field>
          <Button type="submit" icon={KeyRound} disabled={savingPw} className="w-full">{savingPw ? 'Changing...' : 'Change password'}</Button>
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
        title="System status"
        action={health ? (health.postgresConnected ? <Badge tone="success">PostgreSQL connected</Badge> : <Badge tone="warning">Temporary storage</Badge>) : undefined}
      />
      <div className="p-4 text-xs text-slate-600 space-y-2">
        {failed && <Alert tone="danger">Could not reach the server.</Alert>}
        {health && !health.postgresConnected && (
          <Alert tone="warning">
            The database is not connected. Data is kept in the server's temporary memory and will be lost when the server restarts. Check the PG settings in the .env file.
            {health.postgresError && <span className="block mt-1 font-mono text-[10px] opacity-80 break-all">{health.postgresError}</span>}
          </Alert>
        )}
        {health?.postgresConnected && <p>All data is stored permanently in the database.</p>}
        {health && <p className="text-slate-400">Last checked: {new Date(health.timestamp).toLocaleString()}</p>}
      </div>
    </Card>
  );
}
