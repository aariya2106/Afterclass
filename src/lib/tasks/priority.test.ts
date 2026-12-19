import { describe, expect, it } from "vitest";
import { dueInfoForDate, rankPendingTasks, type PrioritySubject } from "./priority";

const TODAY = "2026-12-18";

const SUBJECTS = new Map<string, PrioritySubject>([
  ["bio", { id: "bio", name: "Biology", strength: "weak", goal_percentage: 90 }],
  ["hist", { id: "hist", name: "History", strength: "strong", goal_percentage: 80 }],
]);

describe("task deadline urgency and priority ranking", () => {
  it("computes due-date labels and urgency scores accurately", () => {
    expect(dueInfoForDate(null, TODAY)).toEqual({
      score: 0,
      label: "No deadline",
      tone: "normal",
    });
    expect(dueInfoForDate("2026-12-16", TODAY)).toEqual({
      score: 1,
      label: "2 days overdue",
      tone: "overdue",
    });
    expect(dueInfoForDate("2026-12-18", TODAY)).toEqual({
      score: 1,
      label: "Due today",
      tone: "urgent",
    });
    expect(dueInfoForDate("2026-12-19", TODAY)).toEqual({
      score: 0.95,
      label: "Due tomorrow",
      tone: "urgent",
    });
    expect(dueInfoForDate("2026-12-22", TODAY).tone).toBe("urgent");
    expect(dueInfoForDate("2026-12-28", TODAY).tone).toBe("normal");
  });

  it("ranks overdue and weak-subject tasks highest and excludes done tasks", () => {
    const ranked = rankPendingTasks(
      [
        {
          id: "t-done",
          title: "Completed essay",
          subject_id: "bio",
          due_date: "2026-12-15",
          estimate: 30,
          status: "done",
        },
        {
          id: "t-hist",
          title: "Read chapter 4",
          subject_id: "hist",
          due_date: "2026-12-25",
          estimate: 20,
          status: "pending",
        },
        {
          id: "t-bio",
          title: "Revise cell respiration",
          subject_id: "bio",
          due_date: "2026-12-18",
          estimate: 25,
          status: "pending",
        },
      ],
      SUBJECTS,
      TODAY
    );

    expect(ranked).toHaveLength(2);
    expect(ranked[0].task.id).toBe("t-bio");
    expect(ranked[0].score).toBe(100);
    expect(ranked[0].reason).toContain("Biology (weak subject)");
    expect(ranked[0].reason).toContain("due today");
    expect(ranked[1].task.id).toBe("t-hist");
  });
});
