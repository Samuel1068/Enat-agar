import React, { useState } from 'react';
import { CheckCircle2, RotateCcw, XCircle } from 'lucide-react';
import { api } from '../../api';
import { MISSED_REASONS, VISIT_STATE_LABEL, VISIT_STATE_TONE, VisitInfo, formatDual } from '../../lib/staff';
import { cn } from '../../lib/utils';
import { Badge, Button, Field, Sheet, useInputClass, useToast } from './ui';

export function VisitStateBadge({ visit }: { visit: VisitInfo }) {
  return <Badge tone={VISIT_STATE_TONE[visit.state]}>{VISIT_STATE_LABEL[visit.state]}</Badge>;
}

/**
 * Mark an ANC visit as completed or missed (with a reason), or undo the mark.
 * Used in the patient detail panel and in the Today / Appointments lists.
 */
export function VisitActions({ patientId, patientName, visit, onChanged, compact }: {
  patientId: number;
  patientName?: string;
  visit: VisitInfo;
  onChanged: () => void;
  compact?: boolean;
}) {
  const toast = useToast();
  const inputCls = useInputClass();
  const [busy, setBusy] = useState(false);
  const [askReason, setAskReason] = useState(false);
  const [reason, setReason] = useState('');

  const save = async (status: 'completed' | 'missed' | 'scheduled', missedReason?: string) => {
    setBusy(true);
    try {
      await api.updateAppointmentStatus(patientId, {
        appointmentId: visit.record?.id,
        week: visit.week,
        appointmentDate: visit.date.toISOString(),
        description: `${visit.week}ኛው ሳምንት ክትትል`,
        status,
        missedReason
      });
      toast(status === 'completed' ? 'Visit marked as completed' : status === 'missed' ? 'Visit marked as missed' : 'Mark removed');
      setAskReason(false);
      setReason('');
      onChanged();
    } catch (err: any) {
      toast(err.message || 'Could not update the visit status', 'danger');
    } finally {
      setBusy(false);
    }
  };

  const marked = visit.state === 'completed' || visit.state === 'missed' || visit.state === 'rescheduled';
  const canMark = visit.state !== 'upcoming';

  return (
    <>
      <div className="flex items-center gap-1.5 shrink-0">
        {marked ? (
          <Button variant="ghost" size="sm" icon={RotateCcw} disabled={busy} onClick={() => save('scheduled')} title="Undo">
            {!compact && 'Undo'}
          </Button>
        ) : canMark ? (
          <>
            <Button
              size="sm"
              className="bg-emerald-600 text-white hover:bg-emerald-700"
              icon={CheckCircle2}
              disabled={busy}
              onClick={() => save('completed')}
              aria-label="Mark completed"
            >
              {compact ? '' : 'Attended'}
            </Button>
            <Button
              size="sm"
              variant="secondary"
              className="text-red-600 border-red-200 hover:bg-red-50"
              icon={XCircle}
              disabled={busy}
              onClick={() => setAskReason(true)}
              aria-label="Mark missed"
            >
              {compact ? '' : 'Missed'}
            </Button>
          </>
        ) : null}
      </div>

      <Sheet
        open={askReason}
        onClose={() => setAskReason(false)}
        title="Missed visit"
        subtitle={`${patientName ? patientName + ' · ' : ''}Week ${visit.week} · ${formatDual(visit.date)}`}
        footer={
          <div className="flex gap-2">
            <Button variant="secondary" className="flex-1" onClick={() => setAskReason(false)}>Cancel</Button>
            <Button variant="danger" className="flex-1" disabled={busy} onClick={() => save('missed', reason.trim() || undefined)}>
              Record as missed
            </Button>
          </div>
        }
      >
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {MISSED_REASONS.map(r => (
              <button
                key={r}
                type="button"
                onClick={() => setReason(r)}
                className={cn(
                  'px-3 py-2 rounded-xl text-xs font-semibold border transition-all',
                  reason === r ? 'bg-red-50 border-red-300 text-red-700' : 'bg-white border-slate-200 text-slate-600'
                )}
              >
                {r}
              </button>
            ))}
          </div>
          <Field label="Reason (optional)">
            <input className={inputCls} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. No transport" />
          </Field>
        </div>
      </Sheet>
    </>
  );
}
