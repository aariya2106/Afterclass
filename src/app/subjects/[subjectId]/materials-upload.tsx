"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { uploadSubjectMaterial } from "./actions";

type Folder = {
  id: string;
  name: string;
};

export default function MaterialsUpload({
  subjectId,
  folders,
}: {
  subjectId: string;
  folders: Folder[];
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const [folderId, setFolderId] = useState(
    folders.find((folder) => folder.name === "Notes")?.id ?? folders[0]?.id ?? ""
  );
  const [message, setMessage] = useState("");
  const [isPending, startTransition] = useTransition();

  function handleFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file || !folderId) return;

    setMessage("");

    const form = new FormData();
    form.set("subjectId", subjectId);
    form.set("folderId", folderId);
    form.set("file", file);

    startTransition(async () => {
      const result = await uploadSubjectMaterial(form);

      if (result.ok === false) {
        setMessage(result.error);
        return;
      }

      if (result.processingStatus === "failed") {
        setMessage(result.message ?? "Material uploaded, but processing failed.");
      } else {
        setMessage("Material uploaded and processed successfully.");
      }

      router.refresh();
    });

    event.target.value = "";
  }

  return (
    <div className="flex flex-wrap items-center justify-end gap-2">
      <select
        aria-label="Choose destination folder"
        value={folderId}
        onChange={(event) => setFolderId(event.target.value)}
        disabled={isPending || folders.length === 0}
        className="max-w-[145px] rounded-lg border border-border-subtle bg-bg-surface px-3 py-2.5 text-xs text-text-primary outline-none focus:border-accent-mint disabled:opacity-50"
      >
        {folders.map((folder) => (
          <option key={folder.id} value={folder.id}>
            {folder.name}
          </option>
        ))}
      </select>

      <input
        ref={inputRef}
        type="file"
        accept=".pdf,.docx,.pptx,.txt,.jpg,.jpeg,.png,.webp"
        className="hidden"
        onChange={handleFileChange}
      />

      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        disabled={isPending || !folderId}
        className="inline-flex items-center gap-2 rounded-lg bg-[#F3EAB9] px-4 py-2.5 text-xs font-bold text-[#243B32] shadow-sm transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {isPending ? (
          "Processing material..."
        ) : (
          <>
            <span className="text-base leading-none">+</span>
            Add materials
          </>
        )}
      </button>

      {message && (
        <p
          role="status"
          className={`w-full text-right text-[10px] ${
            message.includes("successfully")
              ? "text-accent-mint"
              : "text-status-red-text"
          }`}
        >
          {message}
        </p>
      )}
    </div>
  );
}