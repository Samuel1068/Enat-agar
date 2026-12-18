import { PatientData } from '../types';
import { addDays, differenceInDays, startOfDay } from 'date-fns';
import { getNextAvailableAppointment } from './ethiopian-calendar';

export function getEffectiveStartDate(p: PatientData | null): Date {
  if (!p) return new Date();
  if (p.calculationMethod === 'lnmp' && p.lnmp) {
    return new Date(p.lnmp);
  } else if (p.calculationMethod === 'ga' && p.gaAtDate && p.gaAtDate.date) {
    const { weeks, days } = p.gaAtDate;
    const totalDays = (weeks * 7) + (days || 0);
    return addDays(new Date(p.gaAtDate.date), -totalDays);
  }
  if (p.lnmp) return new Date(p.lnmp);
  return new Date();
}

export function calculateGA(p: PatientData | null): { weeks: number; days: number } {
  const start = startOfDay(getEffectiveStartDate(p));
  const today = startOfDay(new Date());
  const diffDays = differenceInDays(today, start);
  if (diffDays < 0) return { weeks: 0, days: 0 };
  return {
    weeks: Math.floor(diffDays / 7),
    days: diffDays % 7,
  };
}

export function calculateEDD(p: PatientData | null): Date {
  return addDays(getEffectiveStartDate(p), 280);
}

export function getANCSchedule(p: PatientData | null): Array<{ week: number; description: string; date: Date; rawDate: Date }> {
  const start = getEffectiveStartDate(p);
  const weeks = [12, 20, 26, 30, 34, 36, 38, 40, 41, 42];
  return weeks.map(w => {
    const targetDate = addDays(start, w * 7);
    return {
      week: w,
      description:
        w === 12 ? 'ከ12 ሳምንት ወይም ከ3 ወር በፊት' :
        w === 20 ? '20 ሳምንት ወይም 5 ወር ላይ' :
        w === 26 ? '26 ሳምንት ወይም 6 ወር ከ2 ሳምንት ላይ' :
        w === 30 ? '30 ሳምንት ወይም 7 ወር ከ2 ሳምንት ላይ' :
        w === 34 ? '34 ሳምንት ወይም 8 ወር ከ2 ሳምንት ላይ' :
        w === 36 ? '36 ሳምንት ወይም 9 ወር ሲገባ' :
        w === 38 ? '38 ሳምንት ላይ' :
        w === 40 ? '40 ሳምንት ላይ' :
        w === 41 ? '41 ሳምንት ላይ' :
        '42 ሳምንት ክትትል',
      rawDate: targetDate,
      date: getNextAvailableAppointment(targetDate),
    };
  });
}
