import React, { useMemo, useState } from 'react';
import { CalendarCheck2, CalendarDays, CalendarPlus, ChevronLeft, ChevronRight, Lock, Plus, Trash2, Wand2 } from 'lucide-react';
import { api } from '../../api';
import type { CustomHoliday } from '../../types';
import { EthiopianDatePicker } from '../EthiopianDatePicker';
import { formatLocalYMD, fromEC, parseLocalYMD, setCustomHolidays, toEC } from '../../lib/ethiopian-calendar';
import { BUILT_IN_HOLIDAYS, PRESET_HOLIDAYS, currentEthiopianYear, holidayDisplayName, presetYMD } from '../../lib/holidays';
import { daysUntil, formatDual, relativeDayLabel } from '../../lib/staff';
import { cn } from '../../lib/utils';
import { Alert, Badge, Button, Card, CardHeader, EmptyState, Field, Segmented, useInputClass, useStaffTheme, useToast } from './ui';

/**
 * Holiday calendar for the admin (editable) and clinicians (read-only).
 * Every date is shown in both the Ethiopian and Gregorian calendars.
 */
export function HolidaySettings({ holidays, onHolidaysChange, editable }: {
  holidays: CustomHoliday[];
  onHolidaysChange: (next: CustomHoliday[]) => void;
  editable: boolean;
}) {
  const theme = useStaffTheme();
  const toast = useToast();
  const inputCls = useInputClass();
  const [year, setYear] = useState(currentEthiopianYear());
  const [name, setName] = useState('');
  const [calendar, setCalendar] = useState<'ethiopian' | 'gregorian'>('ethiopian');
  const [dateYMD, setDateYMD] = useState(() => formatLocalYMD(new Date()));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const yearStart = formatLocalYMD(fromEC(year, 1, 1));
  const yearEnd = formatLocalYMD(fromEC(year + 1, 1, 1));
  const inYear = (ymd: string) => ymd >= yearStart && ymd < yearEnd;
  const savedDates = useMemo(() => new Set(holidays.map(h => h.holiday_date.slice(0, 10))), [holidays]);
  const savedThisYear = holidays
    .filter(h => inYear(h.holiday_date.slice(0, 10)))
    .sort((a, b) => a.holiday_date.localeCompare(b.holiday_date));
  const otherYearsCount = holidays.length - savedThisYear.length;

  const refresh = async () => {
    const res = await api.getHolidays();
    const list = res.holidays || [];
    setCustomHolidays(list);
    onHolidaysChange(list);
  };

  const save = async (holidayName: string, ymd: string, calendarType: 'ethiopian' | 'gregorian') => {
    await api.createHoliday({ name: holidayName, holiday_date: ymd, calendar_type: calendarType });
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!name.trim()) {
      setError('Enter the holiday name');
      return;
    }
    setSaving(true);
    try {
      await save(name.trim(), dateYMD, calendar);
      await refresh();
      toast(`${name.trim()} saved`);
      setName('');
      const ec = toEC(parseLocalYMD(dateYMD));
      if (ec.year !== year) setYear(ec.year);
    } catch (err: any) {
      setError(err.message || 'Could not save the holiday');
    } finally {
      setSaving(false);
    }
  };

  const addPreset = async (presetName: string, ymd: string) => {
    setSaving(true);
    try {
      await save(presetName, ymd, 'ethiopian');
      await refresh();
      toast(`${presetName} saved`);
    } catch (err: any) {
      toast(err.message || 'Could not save', 'danger');
    } finally {
      setSaving(false);
    }
  };

  const addAllPresets = async () => {
    const todo = PRESET_HOLIDAYS
      .map(p => ({ name: p.name, ymd: presetYMD(p, year) }))
      .filter((p): p is { name: string; ymd: string } => Boolean(p.ymd) && !savedDates.has(p.ymd!));
    if (todo.length === 0) return;
    setSaving(true);
    try {
      for (const p of todo) await save(p.name, p.ymd, 'ethiopian');
      await refresh();
      toast(`${todo.length} holidays saved`);
    } catch (err: any) {
      toast(err.message || 'Could not save', 'danger');
    } finally {
      setSaving(false);
    }
  };

  const remove = async (h: CustomHoliday) => {
    if (!h.id || !window.confirm(`Delete "${holidayDisplayName(h.name)}"?`)) return;
    try {
      await api.deleteHoliday(h.id);
      await refresh();
      toast('Holiday deleted');
    } catch (err: any) {
      toast(err.message || 'Could not delete the holiday', 'danger');
    }
  };

  const startManual = (presetName: string) => {
    setName(presetName);
    setCalendar('gregorian');
    document.getElementById('holiday-form')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const pendingPresets = PRESET_HOLIDAYS.filter(p => {
    const ymd = presetYMD(p, year);
    return ymd && !savedDates.has(ymd);
  }).length;

  const dateCell = (ymd: string) => {
    const d = parseLocalYMD(ymd);
    const dd = daysUntil(d);
    return (
      <div className="min-w-0">
        <p className="text-xs font-semibold text-slate-800">{formatDual(d, true)}</p>
        {dd >= 0 && dd <= 60 && <p className={cn('text-[10px] font-semibold', theme.text)}>{relativeDayLabel(d)}</p>}
      </div>
    );
  };

  return (
    <div className="space-y-4">
      {/* Year switcher */}
      <Card className="p-3 flex items-center justify-between gap-2">
        <Button variant="ghost" size="sm" icon={ChevronLeft} onClick={() => setYear(y => y - 1)} aria-label="Previous year" />
        <div className="text-center">
          <p className="text-base font-extrabold text-slate-900">{year} EC</p>
          <p className="text-[11px] text-slate-500">{yearStart} — {formatLocalYMD(new Date(parseLocalYMD(yearEnd).getTime() - 86400000))} (GC)</p>
        </div>
        <Button variant="ghost" size="sm" icon={ChevronRight} onClick={() => setYear(y => y + 1)} aria-label="Next year" />
      </Card>

      <Alert tone="info">
        ANC visits that fall on a holiday or a weekend move automatically to the next working day, and the mother gets a reminder the day before.
      </Alert>

      <div className="grid gap-4 lg:grid-cols-2 items-start">
        {/* Saved */}
        <Card className="lg:row-span-2">
          <CardHeader icon={CalendarCheck2} title={`Saved holidays (${savedThisYear.length})`} subtitle={otherYearsCount > 0 ? `In other years: ${otherYearsCount}` : undefined} />
          {savedThisYear.length === 0 ? (
            <EmptyState icon={CalendarDays} title="No holidays saved for this year" hint={editable ? 'Add one of the presets below or enter a new one.' : undefined} />
          ) : (
            <ul className="divide-y divide-slate-100">
              {savedThisYear.map(h => (
                <li key={h.id || h.holiday_date} className={cn('px-4 py-3 flex items-center gap-3', daysUntil(parseLocalYMD(h.holiday_date)) < 0 && 'opacity-60')}>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="text-sm font-bold text-slate-900 truncate">{holidayDisplayName(h.name)}</span>
                      <Badge tone="accent">{h.calendar_type === 'gregorian' ? 'GC' : 'EC'}</Badge>
                    </div>
                    {dateCell(h.holiday_date.slice(0, 10))}
                  </div>
                  {editable && (
                    <button type="button" onClick={() => remove(h)} className="p-2 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50" aria-label={`Delete ${h.name}`}>
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Card>

        {/* Presets */}
        {editable && (
          <Card>
            <CardHeader
              icon={Wand2}
              title="Holiday presets"
              subtitle="Dates are calculated for the selected year"
              action={pendingPresets > 0 ? <Button size="sm" variant="soft" disabled={saving} onClick={addAllPresets}>Add all ({pendingPresets})</Button> : undefined}
            />
            <ul className="divide-y divide-slate-100">
              {PRESET_HOLIDAYS.map(p => {
                const ymd = presetYMD(p, year);
                const added = ymd ? savedDates.has(ymd) : false;
                return (
                  <li key={p.key} className="px-4 py-3 flex items-center gap-3">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-bold text-slate-900">{p.english} <span className="text-[11px] font-normal text-slate-400">{p.name}</span></p>
                      {ymd ? dateCell(ymd) : <p className="text-[11px] text-slate-500">Set by moon sighting — enter the date</p>}
                    </div>
                    {ymd ? (
                      added ? <Badge tone="success">Saved</Badge> :
                        <Button size="sm" variant="secondary" icon={Plus} disabled={saving} onClick={() => addPreset(p.name, ymd)}>Add</Button>
                    ) : (
                      <Button size="sm" variant="secondary" icon={CalendarPlus} onClick={() => startManual(p.name)}>Enter date</Button>
                    )}
                  </li>
                );
              })}
            </ul>
          </Card>
        )}

        {/* Built-in */}
        <Card>
          <CardHeader icon={Lock} title="Fixed holidays" subtitle="The system already knows these; no need to add them" />
          <ul className="divide-y divide-slate-100">
            {BUILT_IN_HOLIDAYS.map(p => (
              <li key={p.key} className="px-4 py-3 flex items-center gap-3">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-bold text-slate-900">{p.english} <span className="text-[11px] font-normal text-slate-400">{p.name}</span></p>
                  {dateCell(presetYMD(p, year)!)}
                </div>
                <Badge>Automatic</Badge>
              </li>
            ))}
          </ul>
        </Card>

        {/* Add custom */}
        {editable && (
          <Card id="holiday-form" className="scroll-mt-20">
            <CardHeader icon={CalendarPlus} title="New holiday or closure day" subtitle="For example Eid, a local holiday, or a day the facility is closed" />
            <form onSubmit={handleAdd} className="p-4 space-y-4">
              {error && <Alert tone="danger">{error}</Alert>}
              <Field label="Holiday name" required>
                <input className={inputCls} value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Eid al-Fitr" />
              </Field>
              <Segmented
                value={calendar}
                onChange={setCalendar}
                options={[{ value: 'ethiopian', label: 'Ethiopian (EC)' }, { value: 'gregorian', label: 'Gregorian (GC)' }]}
              />
              {calendar === 'ethiopian' ? (
                <EthiopianDatePicker english
                  value={parseLocalYMD(dateYMD).toISOString()}
                  onChange={(iso) => setDateYMD(formatLocalYMD(new Date(iso)))}
                />
              ) : (
                <input type="date" className={inputCls} value={dateYMD} onChange={(e) => e.target.value && setDateYMD(e.target.value)} />
              )}
              <div className={cn('p-3 rounded-xl text-xs', theme.soft)}>
                <p className="text-slate-500">Date to be saved</p>
                <p className={cn('font-bold mt-0.5', theme.textStrong)}>{formatDual(parseLocalYMD(dateYMD), true)}</p>
                {savedDates.has(dateYMD) && <p className="text-amber-700 mt-1">A holiday already exists on this date; saving will replace its name.</p>}
              </div>
              <Button type="submit" icon={Plus} className="w-full" disabled={saving}>{saving ? 'Saving...' : 'Save holiday'}</Button>
            </form>
          </Card>
        )}
      </div>
    </div>
  );
}
