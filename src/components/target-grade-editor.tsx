"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

type TargetGradeEditorProps = {
  subjectId: string;
  initialGoal: number | null;
};

export default function TargetGradeEditor({
  subjectId,
  initialGoal,
}: TargetGradeEditorProps) {
  const [goal, setGoal] = useState(
    initialGoal === null ? "" : String(initialGoal)
  );
  const [editing, setEditing] = useState(initialGoal === null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);

  async function saveGoal(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const value = Number(goal);

    if (!Number.isFinite(value) || value < 1 || value > 100) {
      setError("Enter a percentage between 1 and 100.");
      return;
    }

    setSaving(true);
    setError("");
    setSaved(false);

    try {
      const supabase = createClient();

      const { error: updateError } = await supabase
        .from("subjects")
        .update({ goal_percentage: value })
        .eq("id", subjectId);

      if (updateError) throw updateError;

      setGoal(String(value));
      setEditing(false);
      setSaved(true);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not save your target grade."
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="min-w-[150px] rounded-xl border border-border-subtle bg-bg-surface px-5 py-4">
      <p className="text-[9px] font-bold uppercase tracking-wider text-text-muted">
        Target grade
      </p>

      {!editing ? (
        <>
          <p className="mt-1 text-2xl font-bold">
            {goal}%
          </p>
          <button
            type="button"
            onClick={() => {
              setEditing(true);
              setSaved(false);
            }}
            className="mt-3 rounded-lg bg-accent-lime px-3 py-2 text-xs font-bold text-text-dark transition hover:bg-accent-lime-hover"
          >
            Edit target
          </button>
          {saved && (
            <p className="mt-2 text-[10px] text-accent-mint">
              Target saved.
            </p>
          )}
        </>
      ) : (
        <form onSubmit={saveGoal} className="mt-3 space-y-2">
          <div className="flex items-center gap-2">
            <input
              type="number"
              min="1"
              max="100"
              step="1"
              required
              value={goal}
              onChange={(event) => setGoal(event.target.value)}
              placeholder="e.g. 90"
              aria-label="Target grade percentage"
              className="w-full min-w-0 rounded-lg border border-border-subtle bg-bg-card px-3 py-2 text-sm text-text-primary outline-none focus:border-accent-mint"
            />
            <span className="text-sm font-bold">%</span>
          </div>

          {error && (
            <p className="text-[10px] text-status-red-text">{error}</p>
          )}

          <div className="flex gap-2">
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-accent-mint px-3 py-2 text-xs font-bold text-text-dark transition hover:opacity-90 disabled:opacity-50"
            >
              {saving ? "Saving..." : "Save"}
            </button>

            {initialGoal !== null && (
              <button
                type="button"
                onClick={() => {
                  setGoal(String(initialGoal));
                  setEditing(false);
                  setError("");
                }}
                className="rounded-lg border border-border-subtle px-3 py-2 text-xs font-bold"
              >
                Cancel
              </button>
            )}
          </div>
        </form>
      )}
    </div>
  );
}