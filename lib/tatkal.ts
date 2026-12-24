import type { ClassCode } from "./data";

export type TatkalGroup = "AC" | "NON_AC";

export const TATKAL_AC_CLASSES: readonly ClassCode[] = ["1A", "2A", "3A", "3E", "CC", "EC"];
export const TATKAL_NON_AC_CLASSES: readonly ClassCode[] = ["SL", "2S"];
export const TATKAL_CLASSES: readonly ClassCode[] = [...TATKAL_AC_CLASSES, ...TATKAL_NON_AC_CLASSES];

const IST_OFFSET_MS = 330 * 60 * 1000; // Asia/Kolkata is UTC+05:30 with no DST.

export interface IstParts {
  year: number;
  /** 1–12 */
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
  dateIso: string;
  minutesOfDay: number;
  time12: string;
}

const istFormatter = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Kolkata",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
});

function partValue(parts: Intl.DateTimeFormatPart[], type: Intl.DateTimeFormatPartTypes): number {
  const found = parts.find((part) => part.type === type);
  return found ? Number(found.value) : 0;
}

export function getIstParts(now: Date): IstParts {
  const parts = istFormatter.formatToParts(now);
  const year = partValue(parts, "year");
  const month = partValue(parts, "month");
  const day = partValue(parts, "day");
  const hour = partValue(parts, "hour");
  const minute = partValue(parts, "minute");
  const second = partValue(parts, "second");
  const dateIso = `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  const hour12 = hour % 12 === 0 ? 12 : hour % 12;
  const time12 = `${String(hour12).padStart(2, "0")}:${String(minute).padStart(2, "0")}:${String(second).padStart(2, "0")} ${hour >= 12 ? "PM" : "AM"}`;
  return {
    year,
    month,
    day,
    hour,
    minute,
    second,
    dateIso,
    minutesOfDay: hour * 60 + minute,
    time12,
  };
}

/** Convert an IST calendar date + clock time to the corresponding UTC Date. */
export function istToUtcDate(dateIso: string, hour: number, minute = 0): Date {
  const [year, month, day] = dateIso.split("-").map(Number);
  if (!year || !month || !day) {
    throw new Error(`Invalid ISO date: ${dateIso}`);
  }
  return new Date(Date.UTC(year, month - 1, day, hour, minute, 0, 0) - IST_OFFSET_MS);
}

/** Add calendar days to a YYYY-MM-DD string without involving the local time zone. */
export function addIsoDays(dateIso: string, days: number): string {
  const [year, month, day] = dateIso.split("-").map(Number);
  if (!year || !month || !day) {
    throw new Error(`Invalid ISO date: ${dateIso}`);
  }
  const date = new Date(Date.UTC(year, month - 1, day + days));
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}-${String(date.getUTCDate()).padStart(2, "0")}`;
}

export function formatIsoDate(
  dateIso: string,
  language: "en" | "hi",
  options: Intl.DateTimeFormatOptions = { weekday: "short", day: "numeric", month: "short", year: "numeric" },
): string {
  const [year, month, day] = dateIso.split("-").map(Number);
  if (!year || !month || !day) {
    throw new Error(`Invalid ISO date: ${dateIso}`);
  }
  return new Intl.DateTimeFormat(language === "hi" ? "hi-IN" : "en-IN", {
    ...options,
    timeZone: "UTC",
  }).format(new Date(Date.UTC(year, month - 1, day)));
}

export function isTatkalAcClass(classCode: ClassCode): boolean {
  return TATKAL_AC_CLASSES.includes(classCode);
}

export function tatkalGroup(classCode: ClassCode): TatkalGroup {
  return isTatkalAcClass(classCode) ? "AC" : "NON_AC";
}

/** AC Tatkal opens at 10:00 IST, non-AC at 11:00 IST. */
export function tatkalOpeningHour(classCode: ClassCode): 10 | 11 {
  return isTatkalAcClass(classCode) ? 10 : 11;
}

export interface TatkalOpening {
  /** Journey date, YYYY-MM-DD in IST. */
  journeyDateIso: string;
  /** The morning Tatkal opens (one day before the journey), YYYY-MM-DD in IST. */
  openingDateIso: string;
  openingHour: 10 | 11;
  /** UTC instant when Tatkal opens. */
  opensAtUtc: Date;
  group: TatkalGroup;
}

/** Tatkal opens one day before the journey, excluding the journey day. */
export function getTatkalOpening(journeyDateIso: string, classCode: ClassCode): TatkalOpening {
  const openingDateIso = addIsoDays(journeyDateIso, -1);
  const openingHour = tatkalOpeningHour(classCode);
  return {
    journeyDateIso,
    openingDateIso,
    openingHour,
    opensAtUtc: istToUtcDate(openingDateIso, openingHour, 0),
    group: tatkalGroup(classCode),
  };
}

export type TatkalStatus = "countdown" | "amber" | "open";

export interface TatkalCountdown {
  status: TatkalStatus;
  /** Whole seconds until opening; 0 once open. */
  totalSeconds: number;
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  diffMs: number;
}

export function splitCountdown(totalSeconds: number): Omit<TatkalCountdown, "status" | "diffMs"> {
  const safeSeconds = Math.max(0, Math.floor(totalSeconds));
  const days = Math.floor(safeSeconds / 86400);
  const hours = Math.floor((safeSeconds % 86400) / 3600);
  const minutes = Math.floor((safeSeconds % 3600) / 60);
  const seconds = safeSeconds % 60;
  return { totalSeconds: safeSeconds, days, hours, minutes, seconds };
}

/** Countdown state for a specific opening instant. */
export function getCountdownTo(now: Date, opensAtUtc: Date): TatkalCountdown {
  const diffMs = opensAtUtc.getTime() - now.getTime();
  if (diffMs <= 0) {
    return { status: "open", diffMs, ...splitCountdown(0) };
  }
  const totalSeconds = Math.ceil(diffMs / 1000);
  const status: TatkalStatus = diffMs <= 10 * 60 * 1000 ? "amber" : "countdown";
  return { status, diffMs, ...splitCountdown(totalSeconds) };
}

/**
 * The next Tatkal opening moment for this class group: today's opening if it
 * is still ahead, otherwise tomorrow's. Useful for a live demo countdown even
 * after today's window has already opened.
 */
export function getNextOpening(now: Date, classCode: ClassCode): TatkalOpening {
  const parts = getIstParts(now);
  const openingHour = tatkalOpeningHour(classCode);
  let openingDateIso = parts.dateIso;
  let opensAtUtc = istToUtcDate(openingDateIso, openingHour, 0);
  if (opensAtUtc.getTime() <= now.getTime()) {
    openingDateIso = addIsoDays(openingDateIso, 1);
    opensAtUtc = istToUtcDate(openingDateIso, openingHour, 0);
  }
  return {
    journeyDateIso: addIsoDays(openingDateIso, 1),
    openingDateIso,
    openingHour,
    opensAtUtc,
    group: tatkalGroup(classCode),
  };
}

export function istDatePlusDays(now: Date, days: number): string {
  return addIsoDays(getIstParts(now).dateIso, days);
}

/** Format the current IST wall clock, e.g. "09:42:10 AM". */
export function formatIstClock(now: Date): string {
  return getIstParts(now).time12;
}
