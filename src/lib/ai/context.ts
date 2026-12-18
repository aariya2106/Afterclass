import type { SupabaseClient } from "@supabase/supabase-js";
import { diffDays, localDateKey, zonedToUtc } from "../calendar/dates";
import type { SubjectSummary } from "./schemas";

export type DeadlineAlert = {
  id: string;
  title: string;
  type: string;
  dueLabel: string;
  subjectName: string | null;
  urgent: boolean;
};

export type UsageCounts = {
  chatMessagesToday: number;
  flashcardSetsToday: number;
};

export type StudentStudyContext = {
  studentName: string;
  educationLevel: string | null;
  timeZone: string;
  dailyGoalMinutes: number;
  todayKey: string;
  subjects: SubjectSummary[];
  deadlineAlerts: DeadlineAlert[];
  contextPrompt: string;
  usage: UsageCounts;
};

const WEEKDAYS = ["", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export function formatDeadlineAlert(
  dueTimeIso: string,
  todayKey: string,
  tz: string
): { label: string; urgent: boolean } {
  const dueKey = localDateKey(dueTimeIso, tz);
  const delta = diffDays(todayKey, dueKey);

  if (delta < 0) {
    const daysOver = Math.abs(delta);
    return {
      label: daysOver === 1 ? "1 day overdue" : `${daysOver} days overdue`,
      urgent: true,
    };
  }
  if (delta === 0) return { label: "due today", urgent: true };
  if (delta === 1) return { label: "due tomorrow", urgent: true };
  return { label: `in ${delta} days`, urgent: delta <= 5 };
}

export async function loadStudentStudyContext(
  supabase: SupabaseClient,
  userId: string,
  focusSubjectId?: string | null
): Promise<StudentStudyContext> {
  const { data: profile } = await supabase
    .from("profiles")
    .select("display_name, nickname, education_level, time_zone, daily_goal_minutes")
    .eq("user_id", userId)
    .maybeSingle();

  const tz = profile?.time_zone ?? "UTC";
  const now = new Date();
  const todayKey = localDateKey(now, tz);
  const startOfTodayUtc = zonedToUtc(todayKey, "00:00", tz).toISOString();
  const sevenDaysAgoIso = new Date(now.getTime() - 7 * 86_400_000).toISOString();

  const [
    subjectsRes,
    tasksRes,
    deadlinesRes,
    sessionsRes,
    blocksRes,
    filesRes,
    chatCountRes,
    setCountRes,
  ] = await Promise.all([
    supabase
      .from("subjects")
      .select("id, name, strength, goal_percentage")
      .eq("user_id", userId)
      .order("name", { ascending: true }),

    supabase
      .from("tasks")
      .select("id, title, subject_id, estimate, due_date, status")
      .eq("user_id", userId)
      .eq("status", "pending")
      .order("created_at", { ascending: false })
      .limit(20),

    supabase
      .from("deadlines")
      .select("id, title, type, due_time, subject_id")
      .eq("user_id", userId)
      .is("completed_at", null)
      .order("due_time", { ascending: true })
      .limit(15),

    supabase
      .from("study_sessions")
      .select("subject_id, duration_minutes, completed_at")
      .eq("user_id", userId)
      .gte("completed_at", sevenDaysAgoIso)
      .order("completed_at", { ascending: false })
      .limit(30),

    supabase
      .from("schedule_blocks")
      .select("subject_id, weekday, start_time, end_time")
      .eq("user_id", userId)
      .order("weekday", { ascending: true })
      .order("start_time", { ascending: true }),

    supabase
      .from("files")
      .select("id, subject_id, original_name, mime_type")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(25),

    supabase
      .from("ai_messages")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId)
      .eq("role", "user")
      .gte("created_at", startOfTodayUtc),

    supabase
      .from("flashcard_sets")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId)
      .gte("created_at", startOfTodayUtc),
  ]);

  const subjects: SubjectSummary[] = subjectsRes.data ?? [];
  const subjectMap = new Map(subjects.map((s) => [s.id, s.name]));

  const pendingTasks = tasksRes.data ?? [];
  const deadlines = deadlinesRes.data ?? [];
  const recentSessions = sessionsRes.data ?? [];
  const scheduleBlocks = blocksRes.data ?? [];
  const files = filesRes.data ?? [];

  const deadlineAlerts: DeadlineAlert[] = deadlines
    .map((d) => {
      const info = formatDeadlineAlert(d.due_time, todayKey, tz);
      return {
        id: d.id,
        title: d.title,
        type: d.type,
        dueLabel: info.label,
        subjectName: d.subject_id ? subjectMap.get(d.subject_id) ?? null : null,
        urgent: info.urgent,
      };
    })
    .filter((d) => d.urgent)
    .slice(0, 5);

  const totalRecentMinutes = recentSessions.reduce(
    (sum, s) => sum + (s.duration_minutes ?? 0),
    0
  );

  const studentName =
    profile?.nickname?.trim() ||
    profile?.display_name?.trim() ||
    "Student";

  const focusSubject = focusSubjectId
    ? subjects.find((s) => s.id === focusSubjectId)
    : null;

  const lines: string[] = [
    `Student: ${studentName}`,
    `Education level: ${profile?.education_level ?? "not specified"}`,
    `Local date: ${todayKey} (${tz})`,
    `Daily study goal: ${profile?.daily_goal_minutes ?? 60} minutes`,
    `Study time logged in the last 7 days: ${totalRecentMinutes} minutes across ${recentSessions.length} session(s)`,
  ];

  if (focusSubject) {
    lines.push(`Current focus subject: ${focusSubject.name}`);
  }

  lines.push(
    "",
    "Subjects:",
    subjects.length
      ? subjects
          .map(
            (s) =>
              `- ${s.name} (strength: ${s.strength ?? "mediocre"}${
                s.goal_percentage != null ? `, goal: ${s.goal_percentage}%` : ""
              })`
          )
          .join("\n")
      : "- None added yet"
  );

  lines.push(
    "",
    "Incomplete deadlines:",
    deadlines.length
      ? deadlines
          .map((d) => {
            const info = formatDeadlineAlert(d.due_time, todayKey, tz);
            const subj = d.subject_id ? subjectMap.get(d.subject_id) : null;
            return `- ${d.title} (${d.type}${subj ? `, ${subj}` : ""}) — ${info.label}`;
          })
          .join("\n")
      : "- None"
  );

  lines.push(
    "",
    "Pending tasks:",
    pendingTasks.length
      ? pendingTasks
          .map((t) => {
            const subj = t.subject_id ? subjectMap.get(t.subject_id) : null;
            return `- ${t.title} (${t.estimate} min${subj ? `, ${subj}` : ""}${
              t.due_date ? `, due ${t.due_date}` : ""
            })`;
          })
          .join("\n")
      : "- None"
  );

  if (scheduleBlocks.length > 0) {
    lines.push(
      "",
      "Weekly class timetable:",
      scheduleBlocks
        .slice(0, 15)
        .map((b) => {
          const subj = b.subject_id ? subjectMap.get(b.subject_id) ?? "Class" : "Class";
          return `- ${WEEKDAYS[b.weekday] ?? `Day ${b.weekday}`} ${b.start_time.slice(0, 5)}-${b.end_time.slice(0, 5)}: ${subj}`;
        })
        .join("\n")
    );
  }

  if (files.length > 0) {
    lines.push(
      "",
      "Uploaded subject materials:",
      files
        .map((f) => {
          const subj = f.subject_id ? subjectMap.get(f.subject_id) : null;
          return `- ${f.original_name}${subj ? ` (${subj})` : ""}`;
        })
        .join("\n")
    );
  }

  return {
    studentName,
    educationLevel: profile?.education_level ?? null,
    timeZone: tz,
    dailyGoalMinutes: profile?.daily_goal_minutes ?? 60,
    todayKey,
    subjects,
    deadlineAlerts,
    contextPrompt: lines.join("\n"),
    usage: {
      chatMessagesToday: chatCountRes.count ?? 0,
      flashcardSetsToday: setCountRes.count ?? 0,
    },
  };
}
