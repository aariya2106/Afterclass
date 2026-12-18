// Scheduling logic for the Calendar page. Everything here is a pure function
// (no database, no clock of its own), so it is easy to test.

import {
  type DateKey,
  addDays,
  daysInMonth,
  diffDays,
  endOfWeek,
  localDateKey,
  localTime,
  startOfWeek,
  weekdayOf,
} from "./dates";

// ---------- Types (match the deadlines and schedule_blocks tables) ----------

export type DeadlineType = "assignment" | "exam" | "project" | "other";

export type Deadline = {
  id: string;
  subject_id: string | null;
  title: string;
  type: DeadlineType;
  due_at: string; // timestamptz, e.g. "2026-12-21T17:59:00+00:00"
  notes: string | null;
  completed_at: string | null; // set when the student marks it as done
};

export type ScheduleBlock = {
  id: string;
  subject_id: string | null;
  weekday: number; // 1 = Monday ... 7 = Sunday
  start_time: string; // "09:00" or "09:00:00"
  end_time: string;
};

// ---------- Urgency (PRD: 0-5 days left is red, past due is darker red) ----------

export type Urgency = "overdue" | "urgent" | "normal";

/** Calendar days from today to the due date, in the student's time zone. */
export function daysLeft(dueAt: string | Date, now: Date, tz: string): number {
  return diffDays(localDateKey(now, tz), localDateKey(dueAt, tz));
}

export function urgencyOf(days: number): Urgency {
  if (days < 0) return "overdue";
  return days <= 5 ? "urgent" : "normal";
}

export function daysLeftLabel(days: number): string {
  if (days < 0) return "Overdue";
  if (days === 0) return "Due today";
  return days === 1 ? "1 day left" : `${days} days left`;
}

// ---------- Grids ----------

export type GridCell = {
  dateKey: DateKey;
  day: number; // day of the month, for display
  weekday: number; // 1 = Monday ... 7 = Sunday
  inMonth: boolean; // false for the greyed-out days of the neighbouring months
  isToday: boolean;
};

function makeCell(dateKey: DateKey, todayKey: DateKey, inMonth: boolean): GridCell {
  return {
    dateKey,
    day: Number(dateKey.slice(8)),
    weekday: weekdayOf(dateKey),
    inMonth,
    isToday: dateKey === todayKey,
  };
}

/**
 * Monday-first month grid. `weeks: "auto"` gives 5 or 6 rows as needed;
 * pass 6 to keep the grid the same height every month.
 */
export function buildMonthGrid(
  year: number,
  month: number,
  todayKey: DateKey,
  weeks: "auto" | 6 = "auto",
): GridCell[][] {
  const prefix = `${year}-${String(month).padStart(2, "0")}`;
  const first = `${prefix}-01`;
  const lead = weekdayOf(first) - 1;
  const rows = weeks === 6 ? 6 : Math.ceil((lead + daysInMonth(year, month)) / 7);
  const start = addDays(first, -lead);

  return Array.from({ length: rows }, (_, r) =>
    Array.from({ length: 7 }, (_, c) => {
      const key = addDays(start, r * 7 + c);
      return makeCell(key, todayKey, key.startsWith(prefix));
    }),
  );
}

/** The Monday-to-Sunday week that contains `anchor`. */
export function buildWeek(anchor: DateKey, todayKey: DateKey): GridCell[] {
  const start = startOfWeek(anchor);
  return Array.from({ length: 7 }, (_, i) => makeCell(addDays(start, i), todayKey, true));
}

export function gridRange(cells: GridCell[]): { fromKey: DateKey; toKey: DateKey } {
  return { fromKey: cells[0].dateKey, toKey: cells[cells.length - 1].dateKey };
}

// ---------- Events on days ----------

export type DeadlineEvent = {
  kind: "deadline";
  id: string;
  dateKey: DateKey;
  time: string; // "HH:mm" on the student's clock
  title: string;
  type: DeadlineType;
  subjectId: string | null;
  done: boolean;
  daysLeft: number;
  urgency: Urgency; // always "normal" once the deadline is done
  label: string; // "Overdue", "Due today", "3 days left"
};

export type ClassEvent = {
  kind: "class";
  id: string; // unique per occurrence
  blockId: string;
  dateKey: DateKey;
  startTime: string;
  endTime: string;
  subjectId: string | null;
};

export type CalendarEvent = DeadlineEvent | ClassEvent;

const hhmm = (t: string) => t.slice(0, 5);

function toDeadlineEvent(d: Deadline, now: Date, tz: string): DeadlineEvent {
  const days = daysLeft(d.due_at, now, tz);
  const done = Boolean(d.completed_at);
  return {
    kind: "deadline",
    id: d.id,
    dateKey: localDateKey(d.due_at, tz),
    time: localTime(d.due_at, tz),
    title: d.title,
    type: d.type,
    subjectId: d.subject_id,
    done,
    daysLeft: days,
    urgency: done ? "normal" : urgencyOf(days),
    label: done ? "Done" : daysLeftLabel(days),
  };
}

function compareEvents(a: CalendarEvent, b: CalendarEvent): number {
  const ta = a.kind === "class" ? a.startTime : a.time;
  const tb = b.kind === "class" ? b.startTime : b.time;
  if (ta !== tb) return ta < tb ? -1 : 1;
  if (a.kind !== b.kind) return a.kind === "class" ? -1 : 1;
  return a.id < b.id ? -1 : 1;
}

/**
 * Puts deadlines (on the day they fall due) and weekly class blocks (on every
 * matching weekday) onto the days from `fromKey` to `toKey`, inclusive.
 * Returns a plain object so it can be passed to client components.
 */
export function eventsByDay(args: {
  deadlines: Deadline[];
  blocks: ScheduleBlock[];
  fromKey: DateKey;
  toKey: DateKey;
  tz: string;
  now: Date;
}): Record<DateKey, CalendarEvent[]> {
  const { deadlines, blocks, fromKey, toKey, tz, now } = args;
  const out: Record<DateKey, CalendarEvent[]> = {};
  const push = (e: CalendarEvent) => (out[e.dateKey] ??= []).push(e);

  for (const d of deadlines) {
    const event = toDeadlineEvent(d, now, tz);
    if (event.dateKey >= fromKey && event.dateKey <= toKey) push(event);
  }

  const byWeekday: Record<number, ScheduleBlock[]> = {};
  for (const b of blocks) (byWeekday[b.weekday] ??= []).push(b);

  for (let key = fromKey; key <= toKey; key = addDays(key, 1)) {
    for (const b of byWeekday[weekdayOf(key)] ?? []) {
      push({
        kind: "class",
        id: `${b.id}:${key}`,
        blockId: b.id,
        dateKey: key,
        startTime: hhmm(b.start_time),
        endTime: hhmm(b.end_time),
        subjectId: b.subject_id,
      });
    }
  }

  for (const list of Object.values(out)) list.sort(compareEvents);
  return out;
}

// ---------- Class timetable (the "Class" tab) ----------

/** Seven lists, Monday first, each sorted by start time. */
export function classTimetable(blocks: ScheduleBlock[]): ScheduleBlock[][] {
  const days: ScheduleBlock[][] = Array.from({ length: 7 }, () => []);
  for (const b of blocks) {
    if (b.weekday >= 1 && b.weekday <= 7) {
      days[b.weekday - 1].push({
        ...b,
        start_time: hhmm(b.start_time),
        end_time: hhmm(b.end_time),
      });
    }
  }
  for (const day of days) day.sort((a, b) => a.start_time.localeCompare(b.start_time));
  return days;
}

type TimeSlot = Pick<ScheduleBlock, "weekday" | "start_time" | "end_time">;

/** True when two blocks share time on the same weekday. Back-to-back is fine. */
export function blocksOverlap(a: TimeSlot, b: TimeSlot): boolean {
  return (
    a.weekday === b.weekday &&
    hhmm(a.start_time) < hhmm(b.end_time) &&
    hhmm(b.start_time) < hhmm(a.end_time)
  );
}

// ---------- Upcoming panel ("This week and next") ----------

export type UpcomingItem = {
  id: string;
  title: string;
  type: DeadlineType;
  subjectId: string | null;
  dateKey: DateKey;
  time: string;
  daysLeft: number;
  urgency: Urgency;
  label: string;
};

/** The last day shown in "This week and next": the Sunday of next week. */
export function upcomingWindowEnd(todayKey: DateKey): DateKey {
  return endOfWeek(addDays(todayKey, 7));
}

/**
 * Open deadlines from today to the end of next week, plus any that are
 * already overdue. `count` is the number in the window (the badge).
 */
export function upcoming(deadlines: Deadline[], now: Date, tz: string) {
  const today = localDateKey(now, tz);
  const windowEnd = upcomingWindowEnd(today);

  const open: UpcomingItem[] = deadlines
    .filter((d) => !d.completed_at)
    .map((d) => {
      const e = toDeadlineEvent(d, now, tz);
      return {
        id: e.id,
        title: e.title,
        type: e.type,
        subjectId: e.subjectId,
        dateKey: e.dateKey,
        time: e.time,
        daysLeft: e.daysLeft,
        urgency: e.urgency,
        label: e.label,
      };
    })
    .sort((a, b) => a.dateKey.localeCompare(b.dateKey) || a.time.localeCompare(b.time));

  const overdue = open.filter((i) => i.dateKey < today);
  const items = open.filter((i) => i.dateKey >= today && i.dateKey <= windowEnd);
  return { overdue, items, count: items.length, windowEnd };
}
