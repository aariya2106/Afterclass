import { describe, expect, it } from "vitest";
import {
  addDays,
  diffDays,
  endOfWeek,
  isDateKey,
  localDateKey,
  localTime,
  parseMonthParam,
  shiftMonth,
  startOfWeek,
  weekdayOf,
  zonedToUtc,
} from "./dates";
import {
  type Deadline,
  type ScheduleBlock,
  blocksOverlap,
  buildMonthGrid,
  buildWeek,
  classTimetable,
  daysLeft,
  daysLeftLabel,
  eventsByDay,
  upcoming,
  urgencyOf,
} from "./schedule";

const NY = "America/New_York";
const KOLKATA = "Asia/Kolkata";
// Wednesday 16 December 2026, 02:00 in New York
const NOW = new Date("2026-12-16T07:00:00Z");

const deadline = (over: Partial<Deadline> & { id: string; due_at: string }): Deadline => ({
  subject_id: null,
  title: over.id,
  type: "assignment",
  notes: null,
  completed_at: null,
  ...over,
});

describe("date keys", () => {
  it("does calendar arithmetic", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(diffDays("2026-12-16", "2026-12-21")).toBe(5);
    expect(diffDays("2026-12-16", "2026-12-15")).toBe(-1);
    expect(weekdayOf("2026-12-16")).toBe(3); // Wednesday
    expect(weekdayOf("2026-12-20")).toBe(7); // Sunday
    expect(startOfWeek("2026-12-16")).toBe("2026-12-14");
    expect(endOfWeek("2026-12-16")).toBe("2026-12-20");
  });

  it("moves between months and reads ?m=", () => {
    expect(shiftMonth(2026, 12, 1)).toEqual({ year: 2027, month: 1 });
    expect(shiftMonth(2026, 1, -1)).toEqual({ year: 2025, month: 12 });
    expect(parseMonthParam("2027-03", "2026-12-16")).toEqual({ year: 2027, month: 3 });
    expect(parseMonthParam("nonsense", "2026-12-16")).toEqual({ year: 2026, month: 12 });
    expect(parseMonthParam("2026-13", "2026-12-16")).toEqual({ year: 2026, month: 12 });
  });

  it("rejects impossible dates", () => {
    expect(isDateKey("2026-02-28")).toBe(true);
    expect(isDateKey("2026-02-31")).toBe(false);
    expect(isDateKey("16/12/2026")).toBe(false);
  });
});

describe("time zones", () => {
  it("finds the local date and time of a moment", () => {
    const moment = "2026-12-16T20:00:00Z";
    expect(localDateKey(moment, NY)).toBe("2026-12-16");
    expect(localDateKey(moment, KOLKATA)).toBe("2026-12-17");
    expect(localTime(moment, KOLKATA)).toBe("01:30");
  });

  it("turns a local date and time into a moment", () => {
    expect(zonedToUtc("2026-12-17", "01:30", KOLKATA).toISOString()).toBe("2026-12-16T20:00:00.000Z");
    expect(zonedToUtc("2026-12-16", "09:00", NY).toISOString()).toBe("2026-12-16T14:00:00.000Z");
    expect(zonedToUtc("2026-07-01", "09:00", NY).toISOString()).toBe("2026-07-01T13:00:00.000Z");
  });

  it("handles the day clocks change", () => {
    // New York springs forward on 8 March 2026
    expect(zonedToUtc("2026-03-07", "12:00", NY).toISOString()).toBe("2026-03-07T17:00:00.000Z");
    expect(zonedToUtc("2026-03-08", "12:00", NY).toISOString()).toBe("2026-03-08T16:00:00.000Z");
  });
});

describe("month grid (Monday first)", () => {
  const today = "2026-12-16";

  it("lays out December 2026", () => {
    const grid = buildMonthGrid(2026, 12, today);
    expect(grid).toHaveLength(5);
    expect(grid.every((row) => row.length === 7)).toBe(true);
    expect(grid[0][0]).toMatchObject({ dateKey: "2026-11-30", day: 30, inMonth: false });
    expect(grid[0][1]).toMatchObject({ dateKey: "2026-12-01", weekday: 2, inMonth: true });
    expect(grid[4][6].dateKey).toBe("2027-01-03");
  });

  it("marks today and finds Christmas on a Friday", () => {
    const grid = buildMonthGrid(2026, 12, today);
    expect(grid[2][2]).toMatchObject({ dateKey: "2026-12-16", isToday: true });
    expect(grid.flat().filter((c) => c.isToday)).toHaveLength(1);
    expect(grid[3][4]).toMatchObject({ dateKey: "2026-12-25", weekday: 5 });
  });

  it("uses 4, 5 or 6 rows as needed, or always 6", () => {
    expect(buildMonthGrid(2027, 2, today)).toHaveLength(4); // starts on a Monday, 28 days
    expect(buildMonthGrid(2026, 8, today)).toHaveLength(6); // starts on a Saturday
    expect(buildMonthGrid(2027, 2, today, 6)).toHaveLength(6);
  });

  it("builds a Monday-to-Sunday week", () => {
    const week = buildWeek("2026-12-16", today);
    expect(week.map((c) => c.dateKey)).toEqual([
      "2026-12-14", "2026-12-15", "2026-12-16", "2026-12-17", "2026-12-18", "2026-12-19", "2026-12-20",
    ]);
  });
});

describe("urgency", () => {
  it("is red from 0 to 5 days and overdue below 0", () => {
    expect(urgencyOf(-1)).toBe("overdue");
    expect(urgencyOf(0)).toBe("urgent");
    expect(urgencyOf(5)).toBe("urgent");
    expect(urgencyOf(6)).toBe("normal");
  });

  it("counts calendar days in the student's time zone", () => {
    expect(daysLeft("2026-12-21T17:00:00Z", NOW, NY)).toBe(5);
    expect(daysLeft("2026-12-22T17:00:00Z", NOW, NY)).toBe(6);
    expect(daysLeft("2026-12-15T17:00:00Z", NOW, NY)).toBe(-1);
    // 22:00 tonight in New York is still "today"
    expect(daysLeft("2026-12-17T03:00:00Z", NOW, NY)).toBe(0);
    // the same moment is already tomorrow morning in India
    expect(daysLeft("2026-12-17T03:00:00Z", NOW, KOLKATA)).toBe(1);
  });

  it("labels days left", () => {
    expect(daysLeftLabel(-3)).toBe("Overdue");
    expect(daysLeftLabel(0)).toBe("Due today");
    expect(daysLeftLabel(1)).toBe("1 day left");
    expect(daysLeftLabel(3)).toBe("3 days left");
  });
});

describe("events on days", () => {
  const blocks: ScheduleBlock[] = [
    { id: "b1", subject_id: "s1", weekday: 1, start_time: "09:00:00", end_time: "10:00:00" },
    { id: "b2", subject_id: "s2", weekday: 1, start_time: "08:00:00", end_time: "08:45:00" },
  ];

  it("repeats classes weekly and sorts each day by time", () => {
    const deadlines = [
      deadline({ id: "d1", due_at: "2026-12-21T14:00:00Z" }), // Monday 09:00 in New York
    ];
    const byDay = eventsByDay({ deadlines, blocks, fromKey: "2026-12-14", toKey: "2026-12-27", tz: NY, now: NOW });

    expect(Object.keys(byDay).sort()).toEqual(["2026-12-14", "2026-12-21"]);
    expect(byDay["2026-12-21"].map((e) => e.id)).toEqual(["b2:2026-12-21", "b1:2026-12-21", "d1"]);
    expect(byDay["2026-12-14"].every((e) => e.kind === "class")).toBe(true);
  });

  it("leaves out deadlines outside the range and keeps done ones calm", () => {
    const deadlines = [
      deadline({ id: "inside", due_at: "2026-12-18T17:00:00Z", completed_at: "2026-12-17T10:00:00Z" }),
      deadline({ id: "outside", due_at: "2027-01-20T17:00:00Z" }),
    ];
    const byDay = eventsByDay({ deadlines, blocks: [], fromKey: "2026-11-30", toKey: "2027-01-03", tz: NY, now: NOW });
    const events = Object.values(byDay).flat();

    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({ id: "inside", done: true, urgency: "normal", label: "Done" });
  });

  it("flags urgent deadlines", () => {
    const deadlines = [deadline({ id: "soon", due_at: "2026-12-19T17:00:00Z" })];
    const byDay = eventsByDay({ deadlines, blocks: [], fromKey: "2026-12-14", toKey: "2026-12-20", tz: NY, now: NOW });
    expect(byDay["2026-12-19"][0]).toMatchObject({ urgency: "urgent", daysLeft: 3, label: "3 days left" });
  });
});

describe("class timetable", () => {
  it("groups by weekday, trims seconds and sorts by start", () => {
    const table = classTimetable([
      { id: "a", subject_id: null, weekday: 3, start_time: "14:00:00", end_time: "15:00:00" },
      { id: "b", subject_id: null, weekday: 3, start_time: "09:00:00", end_time: "10:00:00" },
      { id: "c", subject_id: null, weekday: 7, start_time: "11:00:00", end_time: "12:00:00" },
    ]);
    expect(table).toHaveLength(7);
    expect(table[2].map((b) => [b.id, b.start_time])).toEqual([["b", "09:00"], ["a", "14:00"]]);
    expect(table[6]).toHaveLength(1);
    expect(table[0]).toHaveLength(0);
  });

  it("detects overlapping classes but allows back-to-back", () => {
    const base = { weekday: 2, start_time: "09:00", end_time: "10:00" };
    expect(blocksOverlap(base, { weekday: 2, start_time: "10:00", end_time: "11:00" })).toBe(false);
    expect(blocksOverlap(base, { weekday: 2, start_time: "09:30", end_time: "10:30" })).toBe(true);
    expect(blocksOverlap(base, { weekday: 2, start_time: "08:00:00", end_time: "09:00:00" })).toBe(false);
    expect(blocksOverlap(base, { weekday: 3, start_time: "09:30", end_time: "10:30" })).toBe(false);
  });
});

describe("upcoming panel", () => {
  it("covers today to the end of next week, plus overdue", () => {
    const list = [
      deadline({ id: "overdue", due_at: "2026-12-15T17:00:00Z" }),
      deadline({ id: "today", due_at: "2026-12-16T22:00:00Z" }),
      deadline({ id: "edge", due_at: "2026-12-27T17:00:00Z" }), // Sunday of next week
      deadline({ id: "later", due_at: "2026-12-28T17:00:00Z" }),
      deadline({ id: "done", due_at: "2026-12-18T17:00:00Z", completed_at: "2026-12-16T01:00:00Z" }),
      deadline({ id: "old-done", due_at: "2026-12-01T17:00:00Z", completed_at: "2026-12-01T01:00:00Z" }),
    ];
    const result = upcoming(list, NOW, NY);

    expect(result.windowEnd).toBe("2026-12-27");
    expect(result.overdue.map((i) => i.id)).toEqual(["overdue"]);
    expect(result.items.map((i) => i.id)).toEqual(["today", "edge"]);
    expect(result.count).toBe(2);
  });

  it("is empty when nothing is scheduled", () => {
    expect(upcoming([], NOW, NY)).toMatchObject({ overdue: [], items: [], count: 0 });
  });
});
