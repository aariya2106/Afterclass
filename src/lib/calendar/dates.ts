// Calendar date helpers.
//
// A "date key" is a plain calendar date such as "2026-12-16". Keys are added,
// compared and subtracted as calendar dates (no clock time), which avoids
// daylight-saving bugs. Time zones only come into play when turning a real
// moment in time (a deadline's due_at) into a key, or the other way round.

export type DateKey = string;

const MS_PER_DAY = 86_400_000;

// ---------- Calendar-date arithmetic (no time zones involved) ----------

export function parseKey(key: DateKey): Date {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

export function toKey(date: Date): DateKey {
  return date.toISOString().slice(0, 10);
}

export function addDays(key: DateKey, n: number): DateKey {
  return toKey(new Date(parseKey(key).getTime() + n * MS_PER_DAY));
}

/** Whole days from `from` to `to` (negative if `to` is earlier). */
export function diffDays(from: DateKey, to: DateKey): number {
  return Math.round((parseKey(to).getTime() - parseKey(from).getTime()) / MS_PER_DAY);
}

/** 1 = Monday ... 7 = Sunday. Matches schedule_blocks.weekday. */
export function weekdayOf(key: DateKey): number {
  const d = parseKey(key).getUTCDay();
  return d === 0 ? 7 : d;
}

export function startOfWeek(key: DateKey): DateKey {
  return addDays(key, 1 - weekdayOf(key));
}

export function endOfWeek(key: DateKey): DateKey {
  return addDays(key, 7 - weekdayOf(key));
}

export function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

export function monthKey(year: number, month: number): string {
  return `${year}-${String(month).padStart(2, "0")}`;
}

export function shiftMonth(year: number, month: number, delta: number) {
  const index = year * 12 + (month - 1) + delta;
  return { year: Math.floor(index / 12), month: (index % 12) + 1 };
}

/** Reads "?m=2026-12". Anything invalid falls back to the month of `fallbackKey`. */
export function parseMonthParam(value: string | undefined, fallbackKey: DateKey) {
  const match = value?.match(/^(\d{4})-(0[1-9]|1[0-2])$/);
  if (match) return { year: Number(match[1]), month: Number(match[2]) };
  const [y, m] = fallbackKey.split("-").map(Number);
  return { year: y, month: m };
}

export function isDateKey(value: unknown): value is DateKey {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  return toKey(parseKey(value)) === value; // rejects 2026-02-31
}

export function isTime(value: unknown): value is string {
  return typeof value === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
}

/** "December 2026" */
export function formatMonthTitle(year: number, month: number): string {
  return new Intl.DateTimeFormat("en-US", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(year, month - 1, 1)));
}

// ---------- Time zones (the student's profiles.time_zone) ----------

const formatters = new Map<string, Intl.DateTimeFormat>();

function formatterFor(tz: string): Intl.DateTimeFormat {
  let f = formatters.get(tz);
  if (!f) {
    f = new Intl.DateTimeFormat("en-US", {
      timeZone: tz,
      hourCycle: "h23",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
    formatters.set(tz, f);
  }
  return f;
}

function partsOf(instant: Date, tz: string) {
  const out: Record<string, number> = {};
  for (const p of formatterFor(tz).formatToParts(instant)) {
    if (p.type !== "literal") out[p.type] = Number(p.value);
  }
  return out;
}

export function isValidTimeZone(tz: string): boolean {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

/** The calendar date a moment falls on for this student. */
export function localDateKey(instant: Date | string, tz: string): DateKey {
  const p = partsOf(new Date(instant), tz);
  return `${p.year}-${String(p.month).padStart(2, "0")}-${String(p.day).padStart(2, "0")}`;
}

/** "HH:mm" on the student's clock. */
export function localTime(instant: Date | string, tz: string): string {
  const p = partsOf(new Date(instant), tz);
  return `${String(p.hour).padStart(2, "0")}:${String(p.minute).padStart(2, "0")}`;
}

function offsetMinutes(at: Date, tz: string): number {
  const p = partsOf(at, tz);
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  return Math.round((asUtc - at.getTime()) / 60_000);
}

/** Turns a date and clock time in the student's time zone into a real moment (UTC). */
export function zonedToUtc(key: DateKey, time: string, tz: string): Date {
  const [y, m, d] = key.split("-").map(Number);
  const [hh, mm] = time.split(":").map(Number);
  const wall = Date.UTC(y, m - 1, d, hh, mm);
  let guess = wall;
  for (let i = 0; i < 2; i++) {
    guess = wall - offsetMinutes(new Date(guess), tz) * 60_000;
  }
  return new Date(guess);
}

/** "Dec 14 – 20, 2026" */
export function formatWeekTitle(fromKey: DateKey, toKey: DateKey): string {
  const fmt = (key: DateKey, options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat("en-US", { timeZone: "UTC", ...options }).format(parseKey(key));
  const sameYear = fromKey.slice(0, 4) === toKey.slice(0, 4);
  const sameMonth = fromKey.slice(0, 7) === toKey.slice(0, 7);

  const from = fmt(fromKey, sameYear ? { month: "short", day: "numeric" } : { month: "short", day: "numeric", year: "numeric" });
  const to = fmt(toKey, sameMonth ? { day: "numeric" } : { month: "short", day: "numeric" });
  return `${from} – ${to}, ${toKey.slice(0, 4)}`;
}
