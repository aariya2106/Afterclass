import { createClient } from "@/lib/supabase/server";
import {
  type DateKey,
  addDays,
  formatMonthTitle,
  formatWeekTitle,
  isDateKey,
  localDateKey,
  monthKey,
  parseMonthParam,
  shiftMonth,
  zonedToUtc,
} from "./dates";
import {
  type Deadline,
  type GridCell,
  type ScheduleBlock,
  buildMonthGrid,
  buildWeek,
  classTimetable,
  eventsByDay,
  gridRange,
  upcoming,
  upcomingWindowEnd,
} from "./schedule";

export type CalendarView = "month" | "week" | "class";

export type CalendarSearchParams = {
  view?: string;
  m?: string;
  d?: string;
};

export type SubjectInfo = {
  id: string;
  name: string;
  colour: string;
};

const DEADLINE_COLUMNS =
  "id, subject_id, title, type, due_at:due_time, completed_at";

const BLOCK_COLUMNS =
  "id, subject_id, weekday, start_time, end_time";

function must<T>(result: {
  data: T | null;
  error: { message: string } | null;
}): T {
  if (result.error) {
    console.error("Calendar query failed:", result.error.message);
    throw new Error("Could not load your calendar. Please try again.");
  }

  return result.data as T;
}

export async function loadCalendarPage(sp: CalendarSearchParams) {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return null;

  const { data: profile } = await supabase
    .from("profiles")
    .select("time_zone")
    .eq("user_id", user.id)
    .maybeSingle();

  const tz = profile?.time_zone ?? "UTC";

  const now = new Date();
  const todayKey = localDateKey(now, tz);

  const view: CalendarView =
    sp.view === "week" || sp.view === "class" ? sp.view : "month";

  const { year, month } = parseMonthParam(sp.m, todayKey);
  const selectedKey: DateKey = isDateKey(sp.d) ? sp.d : todayKey;

  let grid: GridCell[][] | null = null;
  let week: GridCell[] | null = null;
  let cells: GridCell[];
  let title: string;

  const links = {
    prev: "",
    next: "",
    today: `/calendar?view=${view}`,
  };

  if (view === "month") {
    grid = buildMonthGrid(year, month, todayKey);
    cells = grid.flat();
    title = formatMonthTitle(year, month);

    const prev = shiftMonth(year, month, -1);
    const next = shiftMonth(year, month, 1);

    links.prev = `/calendar?view=month&m=${monthKey(prev.year, prev.month)}`;
    links.next = `/calendar?view=month&m=${monthKey(next.year, next.month)}`;
  } else {
    week = buildWeek(selectedKey, todayKey);
    cells = week;

    title =
      view === "week"
        ? formatWeekTitle(cells[0].dateKey, cells[6].dateKey)
        : "Weekly classes";

    links.prev = `/calendar?view=${view}&d=${addDays(selectedKey, -7)}`;
    links.next = `/calendar?view=${view}&d=${addDays(selectedKey, 7)}`;
  }

  const { fromKey, toKey } = gridRange(cells);

  const rangeStart = zonedToUtc(fromKey, "00:00", tz).toISOString();
  const rangeEnd = zonedToUtc(addDays(toKey, 1), "00:00", tz).toISOString();

  const windowEnd = zonedToUtc(
    addDays(upcomingWindowEnd(todayKey), 1),
    "00:00",
    tz
  ).toISOString();

  const [gridDeadlines, blocks, openDeadlines, subjects] = await Promise.all([
    view === "class"
      ? Promise.resolve([] as Deadline[])
      : supabase
          .from("deadlines")
          .select(DEADLINE_COLUMNS)
          .eq("user_id", user.id)
          .gte("due_time", rangeStart)
          .lt("due_time", rangeEnd)
          .order("due_time")
          .then((result) => must(result) as Deadline[]),

    supabase
      .from("schedule_blocks")
      .select(BLOCK_COLUMNS)
      .eq("user_id", user.id)
      .order("weekday")
      .order("start_time")
      .then((result) => must(result) as ScheduleBlock[]),

    supabase
      .from("deadlines")
      .select(DEADLINE_COLUMNS)
      .eq("user_id", user.id)
      .is("completed_at", null)
      .lt("due_time", windowEnd)
      .order("due_time")
      .limit(100)
      .then((result) => must(result) as Deadline[]),

    supabase
      .from("subjects")
      .select("id, name, colour:color")
      .eq("user_id", user.id)
      .order("name")
      .then((result) => must(result) as SubjectInfo[]),
  ]);

  return {
    tz,
    todayKey,
    view,
    year,
    month,
    selectedKey,
    title,
    links,
    grid,
    week,
    eventsByDay: eventsByDay({
      deadlines: gridDeadlines,
      blocks,
      fromKey,
      toKey,
      tz,
      now,
    }),
    timetable: classTimetable(blocks),
    upcoming: upcoming(openDeadlines, now, tz),
    subjects: Object.fromEntries(
      subjects.map((subject) => [subject.id, subject])
    ) as Record<string, SubjectInfo>,
  };
}
