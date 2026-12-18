import * as EthiopianDate from 'ethiopian-date';
import type { CustomHoliday } from '../types';

export interface ECDate {
  year: number;
  month: number;
  day: number;
}

export const MONTH_NAMES_AM = [
  'መስከረም', 'ጥቅምት', 'ህዳር', 'ታህሳስ', 'ጥር', 'የካቲት',
  'መጋቢት', 'ሚያዝያ', 'ግንቦት', 'ሰኔ', 'ሐምሌ', 'ነሐሴ', 'ጳጉሜ'
];

const HOLIDAYS_STORAGE_KEY = 'enatagar_custom_holidays';

function loadCachedHolidays(): CustomHoliday[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(HOLIDAYS_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

let customHolidaysCache: CustomHoliday[] = loadCachedHolidays();

export function getCustomHolidays(): CustomHoliday[] {
  return customHolidaysCache;
}

export function setCustomHolidays(holidays: CustomHoliday[]) {
  customHolidaysCache = Array.isArray(holidays) ? holidays : [];
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(HOLIDAYS_STORAGE_KEY, JSON.stringify(customHolidaysCache));
      window.dispatchEvent(new CustomEvent('enat-holidays-updated', { detail: customHolidaysCache }));
    } catch {
      // ignore storage errors
    }
  }
}

export function formatLocalYMD(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseLocalYMD(ymd: string): Date {
  const [y, m, d] = ymd.slice(0, 10).split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function toEC(date: Date): ECDate {
  const converter: any = (EthiopianDate as any).toEthiopian ? EthiopianDate : (EthiopianDate as any).default;
  const [year, month, day] = converter.toEthiopian(date.getFullYear(), date.getMonth() + 1, date.getDate());
  return { year, month, day };
}

export function fromEC(year: number, month: number, day: number): Date {
  const converter: any = (EthiopianDate as any).toGregorian ? EthiopianDate : (EthiopianDate as any).default;
  const [gYear, gMonth, gDay] = converter.toGregorian(year, month, day);
  return new Date(gYear, gMonth - 1, gDay);
}

export const MONTH_NAMES_EN = [
  'Meskerem', 'Tikimt', 'Hidar', 'Tahsas', 'Tir', 'Yekatit',
  'Megabit', 'Miyazia', 'Ginbot', 'Sene', 'Hamle', 'Nehase', 'Pagume'
];

/** Ethiopian date with transliterated month names, e.g. "Tahsas 9, 2019 EC". */
export function formatECEn(date: Date): string {
  const ec = toEC(date);
  return `${MONTH_NAMES_EN[ec.month - 1]} ${ec.day}, ${ec.year} EC`;
}

export function formatEC(date: Date): string {
  const ec = toEC(date);
  return `${MONTH_NAMES_AM[ec.month - 1]} ${ec.day}, ${ec.year}`;
}

export function isEthiopianHoliday(date: Date): { isHoliday: boolean; name?: string } {
  const ec = toEC(date);

  // Fixed holidays
  if (ec.month === 1 && ec.day === 1) return { isHoliday: true, name: 'አዲስ ዓመት' };
  if (ec.month === 1 && ec.day === 17) return { isHoliday: true, name: 'መስቀል' };
  if (ec.month === 5 && ec.day === 11) return { isHoliday: true, name: 'ጥምቀት' };
  if (ec.month === 6 && ec.day === 23) return { isHoliday: true, name: 'የዓድዋ ድል' }; // Yekatit 23 (2 March)
  if (ec.month === 9 && ec.day === 20) return { isHoliday: true, name: 'ግንቦት 20' };

  // Admin-configured custom holidays
  const ymd = formatLocalYMD(date);
  const custom = customHolidaysCache.find(h => h.holiday_date?.slice(0, 10) === ymd);
  if (custom) {
    return { isHoliday: true, name: custom.name };
  }

  // Weekend
  const dayOfWeek = date.getDay();
  if (dayOfWeek === 0) return { isHoliday: true, name: 'እሁድ' };
  if (dayOfWeek === 6) return { isHoliday: true, name: 'ቅዳሜ' };

  return { isHoliday: false };
}

export function getNextAvailableAppointment(startDate: Date): Date {
  const date = new Date(startDate);
  let safety = 0;
  while (isEthiopianHoliday(date).isHoliday && safety < 30) {
    date.setDate(date.getDate() + 1);
    safety++;
  }
  return date;
}
