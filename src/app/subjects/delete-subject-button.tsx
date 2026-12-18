"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { deleteSubject } from "./actions";

type Subject = {
  id: string;
  name: string;
};

export default function DeleteSubjectButton({
  subjects,
}: {
  subjects: Subject[];
}) {
  const [selected, setSelected] = useState("");
  const [message, setMessage] = useState("");
  const [isPending, startTransition] = useTransition();
  const router = useRouter();

  function handleDelete() {
    const subject = subjects.find((item) => item.id === selected);
    if (!subject) return;

    const confirmed = window.confirm(
      `Delete "${subject.name}" and all its uploaded materials? This cannot be undone.`
    );

    if (!confirmed) return;

    setMessage("");

    startTransition(async () => {
      const result = await deleteSubject(subject.id);

      if (result.ok === false) {
        setMessage(result.error);
        return;
      }

      setSelected("");
      setMessage("Subject deleted.");
      router.refresh();
    });
  }

  return (
    <div className="relative">
      <details className="group relative">
        <summary
          className={`list-none cursor-pointer rounded-xl border border-status-red-text/40 bg-transparent px-5 py-3 text-sm font-bold text-status-red-text transition hover:bg-status-red-text/10 ${
            subjects.length === 0 ? "pointer-events-none opacity-40" : ""
          }`}
        >
          Delete subject
        </summary>

        <div className="absolute right-0 z-40 mt-3 w-[min(88vw,300px)] space-y-3 rounded-2xl border border-border-subtle bg-bg-card p-4 shadow-2xl">
          <p className="text-sm font-bold">Choose a subject</p>

          <select
            value={selected}
            onChange={(event) => setSelected(event.target.value)}
            disabled={isPending}
            className="w-full rounded-lg border border-border-subtle bg-bg-surface px-3 py-3 text-xs text-text-primary outline-none focus:border-accent-mint"
          >
            <option value="">Select subject...</option>
            {subjects.map((subject) => (
              <option key={subject.id} value={subject.id}>
                {subject.name}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={handleDelete}
            disabled={!selected || isPending}
            className="w-full rounded-lg bg-status-red-text px-4 py-3 text-xs font-bold text-[#26342F] transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-40"
          >
            {isPending ? "Deleting..." : "Delete selected subject"}
          </button>

          {message && (
            <p role="status" className="text-xs text-status-red-text">
              {message}
            </p>
          )}
        </div>
      </details>
    </div>
  );
}