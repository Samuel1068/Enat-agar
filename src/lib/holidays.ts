import { fromEC, formatLocalYMD, toEC } from './ethiopian-calendar';

/**
 * Ethiopian public holidays for the admin's holiday settings.
 *
 * - BUILT_IN: already applied automatically by isEthiopianHoliday() (no need to save them).
 * - Presets with a computed date can be added in one click for any Ethiopian year.
 * - Islamic holidays depend on the moon sighting, so the admin enters their date.
 */

export interface HolidayPreset {
  key: string;
  name: string;
  english: string;
  /** Gregorian date inside the given Ethiopian year, or null when it must be entered by hand. */
  dateFor: (ecYear: number) => Date | null;
}

/** Orthodox (Julian) Easter, returned as a Gregorian date. Valid 1900–2099. */
export function orthodoxEaster(gYear: number): Date {
  const a = gYear % 4;
  const b = gYear % 7;
  const c = gYear % 19;
  const d = (19 * c + 15) % 30;
  const e = (2 * a + 4 * b - d + 34) % 7;
  const month = Math.floor((d + e + 114) / 31); // Julian month (3 = March, 4 = April)
  const day = ((d + e + 114) % 31) + 1;
  return new Date(gYear, month - 1, day + 13); // Julian → Gregorian offset for 1900–2099
}

/** Gregorian year in which the second half (Tir–Pagume) of an Ethiopian year falls. */
function laterGregorianYear(ecYear: number): number {
  return ecYear + 8;
}

function addDays(date: Date, days: number): Date {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d;
}

export const BUILT_IN_HOLIDAYS: HolidayPreset[] = [
  { key: 'enkutatash', name: 'እንቁጣጣሽ (አዲስ ዓመት)', english: 'Ethiopian New Year', dateFor: y => fromEC(y, 1, 1) },
  { key: 'meskel', name: 'መስቀል', english: 'Finding of the True Cross', dateFor: y => fromEC(y, 1, 17) },
  { key: 'timket', name: 'ጥምቀት', english: 'Epiphany', dateFor: y => fromEC(y, 5, 11) },
  { key: 'adwa', name: 'የዓድዋ ድል', english: 'Adwa Victory Day', dateFor: y => fromEC(y, 6, 23) },
  { key: 'ginbot20', name: 'ግንቦት 20', english: 'Downfall of the Derg', dateFor: y => fromEC(y, 9, 20) }
];

export const PRESET_HOLIDAYS: HolidayPreset[] = [
  { key: 'genna', name: 'ገና', english: 'Ethiopian Christmas', dateFor: y => new Date(laterGregorianYear(y), 0, 7) },
  { key: 'siklet', name: 'ስቅለት', english: 'Good Friday', dateFor: y => addDays(orthodoxEaster(laterGregorianYear(y)), -2) },
  { key: 'fasika', name: 'ፋሲካ', english: 'Easter', dateFor: y => orthodoxEaster(laterGregorianYear(y)) },
  { key: 'labour', name: 'የሰራተኞች ቀን', english: 'International Labour Day', dateFor: y => new Date(laterGregorianYear(y), 4, 1) },
  { key: 'patriots', name: 'የአርበኞች ቀን', english: "Patriots' Victory Day", dateFor: y => fromEC(y, 8, 27) },
  { key: 'eid-fitr', name: 'ኢድ አልፈጥር', english: 'Eid al-Fitr', dateFor: () => null },
  { key: 'eid-adha', name: 'ኢድ አልአድሃ (አረፋ)', english: 'Eid al-Adha', dateFor: () => null },
  { key: 'mawlid', name: 'መውሊድ', english: "Prophet's Birthday", dateFor: () => null }
];

export function currentEthiopianYear(now: Date = new Date()): number {
  return toEC(now).year;
}

export function presetYMD(preset: HolidayPreset, ecYear: number): string | null {
  const d = preset.dateFor(ecYear);
  return d ? formatLocalYMD(d) : null;
}

/**
 * English name for a saved holiday. Presets are saved with their Amharic name
 * (mothers see it in the Amharic patient app); staff screens show the English one.
 */
export function holidayDisplayName(name: string): string {
  const match = [...BUILT_IN_HOLIDAYS, ...PRESET_HOLIDAYS].find(h => h.name === name);
  return match ? match.english : name;
}
