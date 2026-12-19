import { diffDays, isDateKey } from "../calendar/dates";

export type PriorityTone = "overdue" | "urgent" | "normal";

export type DueInfo = {
  score: number;
  label: string;
  tone: PriorityTone;
};

export type PrioritySubject = {
  id: string;
  name: string;
  strength?: string | null;
  goal_percentage?: number | null;
};

export type PriorityTaskInput = {
  id: string;
  title: string;
  subject_id?: string | null;
  due_date?: string | null;
  estimate?: number | null;
  status?: string | null;
};

export type RankedTask<T extends PriorityTaskInput = PriorityTaskInput> = {
  task: T;
  subject: PrioritySubject | null;
  score: number;
  due: DueInfo;
  reason: string;
};

export function dueInfoForDate(
  dueDate: string | null | undefined,
  todayKey: string
): DueInfo {
  if (!dueDate) {
    return { score: 0, label: "No deadline", tone: "normal" };
  }

  const key = dueDate.slice(0, 10);
  if (!isDateKey(key)) {
    return { score: 0, label: "No deadline", tone: "normal" };
  }

  const days = diffDays(todayKey, key);

  if (days < 0) {
    const overdueDays = Math.abs(days);
    return {
      score: 1,
      label: overdueDays === 1 ? "1 day overdue" : `${overdueDays} days overdue`,
      tone: "overdue",
    };
  }

  if (days === 0) {
    return { score: 1, label: "Due today", tone: "urgent" };
  }

  if (days === 1) {
    return { score: 0.95, label: "Due tomorrow", tone: "urgent" };
  }

  return {
    score: Math.max(0, 1 - days / 14),
    label: `Due in ${days} days`,
    tone: days <= 5 ? "urgent" : "normal",
  };
}

export function weaknessWeight(strength?: string | null): number {
  switch ((strength || "").toLowerCase()) {
    case "weak":
      return 1;
    case "strong":
      return 0;
    default:
      return 0.5;
  }
}

export function rankPendingTasks<T extends PriorityTaskInput>(
  tasks: T[],
  subjectsById: Map<string, PrioritySubject>,
  todayKey: string
): RankedTask<T>[] {
  return tasks
    .filter((task) => (task.status || "").toLowerCase() !== "done")
    .map((task) => {
      const subject = task.subject_id
        ? subjectsById.get(task.subject_id) ?? null
        : null;

      const due = dueInfoForDate(task.due_date, todayKey);
      const weak = weaknessWeight(subject?.strength);
      const goal = subject?.goal_percentage ?? 80;
      const gradeGap = Math.max(0, Math.min(1, (goal - 70) / 20));
      const score = Math.round(50 * due.score + 30 * weak + 20 * gradeGap);

      const parts: string[] = [];
      if (subject?.name) {
        parts.push(
          subject.strength === "weak"
            ? `${subject.name} (weak subject)`
            : subject.name
        );
      }
      if (due.label !== "No deadline") {
        parts.push(due.label.toLowerCase());
      }
      if (task.estimate) {
        parts.push(`${task.estimate} min`);
      }

      const reason =
        parts.length > 0
          ? `Prioritized: ${parts.join(" · ")}.`
          : "Your highest-priority open task.";

      return { task, subject, score, due, reason };
    })
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      const aDate = a.task.due_date?.slice(0, 10) ?? "9999-12-31";
      const bDate = b.task.due_date?.slice(0, 10) ?? "9999-12-31";
      return aDate.localeCompare(bDate);
    });
}
