import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import MaterialsUpload from "./materials-upload";
import FlashcardDeckViewer, {
  type FlashcardSetWithCards,
} from "@/components/FlashcardDeckViewer";

function formatSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function strengthStyle(strength: string) {
  if (strength === "strong") return "text-[#B9F58C]";
  if (strength === "weak") return "text-status-red-text";
  return "text-accent-lime";
}

export default async function SubjectWorkspace({
  params,
}: {
  params: Promise<{ subjectId: string }>;
}) {
  const { subjectId } = await params;
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  const { data: subject } = await supabase
    .from("subjects")
    .select("id, name, color, strength, goal_percentage, created_at")
    .eq("id", subjectId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (!subject) notFound();

  const [{ data: folders }, { data: files }, { data: flashcardSets }, { data: flashcards }] =
    await Promise.all([
      supabase
        .from("folders")
        .select("id, name, is_default, created_at")
        .eq("subject_id", subject.id)
        .eq("user_id", user.id)
        .order("created_at", { ascending: true }),

      supabase
        .from("files")
        .select("id, folder_id, original_name, storage_path, mime_type, size_bytes, processing_status, created_at")
        .eq("subject_id", subject.id)
        .eq("user_id", user.id)
        .order("created_at", { ascending: false }),

      supabase
        .from("flashcard_sets")
        .select("id, subject_id, title, source_summary, created_at")
        .eq("subject_id", subject.id)
        .eq("user_id", user.id)
        .order("created_at", { ascending: false }),

      supabase
        .from("flashcards")
        .select("id, set_id, subject_id, front, back, position, mastered")
        .eq("subject_id", subject.id)
        .eq("user_id", user.id)
        .order("position", { ascending: true }),
    ]);

  const cardsBySet = new Map<string, FlashcardSetWithCards["cards"]>();
  for (const card of flashcards ?? []) {
    const list = cardsBySet.get(card.set_id) ?? [];
    list.push(card);
    cardsBySet.set(card.set_id, list);
  }

  const subjectFlashcardSets: FlashcardSetWithCards[] = (flashcardSets ?? []).map(
    (set) => ({
      ...set,
      subject_name: subject.name,
      cards: cardsBySet.get(set.id) ?? [],
    })
  );

  const materials = await Promise.all(
    (files ?? []).map(async (file) => {
      const { data } = await supabase.storage
        .from("student-files")
        .createSignedUrl(file.storage_path, 60 * 10);

      return { ...file, signedUrl: data?.signedUrl ?? null };
    })
  );

  const strengthLabel =
    subject.strength.charAt(0).toUpperCase() + subject.strength.slice(1);

  return (
    <div className="min-h-screen bg-bg-canvas text-text-primary">
      <header className="flex h-16 items-center justify-between border-b border-border-subtle bg-bg-surface px-5 sm:px-9">
        <Link
          href="/subjects"
          className="text-sm font-bold text-accent-mint transition hover:text-text-primary"
        >
          ← All subjects
        </Link>
        <Link
          href={`/ai-helper?subject=${subject.id}`}
          className="rounded-xl border border-border-subtle px-4 py-2 text-xs font-bold transition hover:border-accent-mint hover:text-accent-mint"
        >
          ✧ Ask AI
        </Link>
      </header>

      <main className="mx-auto w-full max-w-[1200px] space-y-8 p-5 sm:p-8">
        <section className="rounded-2xl border border-border-subtle bg-bg-card p-6 shadow-lg sm:p-8">
          <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-accent-mint">
            Subject workspace
          </p>

          <div className="mt-3 flex flex-wrap items-start justify-between gap-5">
            <div>
              <h1 className="text-3xl font-black tracking-tight sm:text-4xl">
                {subject.name}
              </h1>
              <p className={`mt-3 text-xs font-bold uppercase tracking-wider ${strengthStyle(subject.strength)}`}>
                {strengthLabel} subject
              </p>
            </div>

            <div className="rounded-xl border border-border-subtle bg-bg-surface px-5 py-4">
              <p className="text-[9px] font-bold uppercase tracking-wider text-text-muted">
                Target grade
              </p>
              <p className="mt-1 text-2xl font-bold">
                {subject.goal_percentage !== null
                  ? `${Number(subject.goal_percentage)}%`
                  : "Not set"}
              </p>
            </div>
          </div>

          <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3">
            <div className="rounded-xl bg-bg-surface p-4">
              <p className="text-[10px] text-text-muted">Total materials</p>
              <p className="mt-1 text-2xl font-bold">{materials.length}</p>
            </div>
            <div className="rounded-xl bg-bg-surface p-4">
              <p className="text-[10px] text-text-muted">Folders</p>
              <p className="mt-1 text-2xl font-bold">{folders?.length ?? 0}</p>
            </div>
            <div className="col-span-2 rounded-xl bg-bg-surface p-4 sm:col-span-1">
              <p className="text-[10px] text-text-muted">Ready materials</p>
              <p className="mt-1 text-2xl font-bold text-accent-mint">
                {materials.filter((file) => file.processing_status === "completed").length}
              </p>
            </div>
          </div>
        </section>

        <section>
          <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-accent-mint">
                Your resources
              </p>
              <h2 className="mt-1 text-xl font-bold">Folders & materials</h2>
            </div>
            <div className="flex flex-col items-end gap-2">
              <span className="text-xs text-text-muted">
                {materials.length} {materials.length === 1 ? "file" : "files"}
              </span>
              <MaterialsUpload
                subjectId={subject.id}
                folders={folders ?? []}
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            {(folders ?? []).map((folder) => {
              const folderFiles = materials.filter(
                (file) => file.folder_id === folder.id
              );

              return (
                <div
                  key={folder.id}
                  className="rounded-2xl border border-border-subtle bg-bg-card p-5 transition hover:border-accent-mint/50"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-2xl text-accent-mint">▤</span>
                    <span className="text-[10px] text-text-muted">
                      {folderFiles.length} files
                    </span>
                  </div>
                  <h3 className="mt-4 font-bold">{folder.name}</h3>
                  <p className="mt-1 text-xs text-text-muted">
                    Materials in this folder
                  </p>
                </div>
              );
            })}
          </div>
        </section>

        <section className="overflow-hidden rounded-2xl border border-border-subtle bg-bg-card shadow-lg">
          <div className="border-b border-border-subtle px-5 py-5 sm:px-7">
            <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-accent-mint">
              Subject library
            </p>
            <h2 className="mt-1 text-xl font-bold">Uploaded materials</h2>
          </div>

          {materials.length > 0 ? (
            <div className="divide-y divide-border-subtle">
              {materials.map((file) => {
                const folder = folders?.find(
                  (item) => item.id === file.folder_id
                );

                return (
                  <div
                    key={file.id}
                    className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 sm:px-7"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold">
                        {file.original_name}
                      </p>
                      <p className="mt-1 text-[10px] text-text-muted">
                        {folder?.name ?? "Folder"} · {formatSize(Number(file.size_bytes))}
                      </p>
                    </div>

                    <div className="flex items-center gap-3">
                      <span className="rounded-md bg-bg-surface px-3 py-1.5 text-[10px] font-bold text-text-muted">
                        {file.processing_status === "completed"
                          ? "Ready"
                          : file.processing_status === "failed"
                            ? "Failed"
                            : "Pending"}
                      </span>

                      {file.signedUrl && (
                        <a
                          href={file.signedUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-xs font-bold text-accent-mint hover:underline"
                        >
                          Open file ↗
                        </a>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="px-6 py-12 text-center">
              <p className="text-sm font-bold">No materials uploaded yet</p>
              <p className="mt-2 text-xs text-text-muted">
                Your files and notes for this subject will appear here.
              </p>
            </div>
          )}
        </section>

        <section className="rounded-2xl border border-border-subtle bg-bg-card p-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-accent-mint">
                Flashcard library
              </p>
              <h2 className="mt-2 text-xl font-bold">Flashcards</h2>
            </div>

            <Link
              href={`/ai-helper?subject=${subject.id}&tab=flashcards`}
              className="inline-flex items-center gap-2 rounded-xl bg-accent-mint px-5 py-3 text-sm font-bold text-text-dark shadow-md transition hover:bg-[#BDE8D7]"
            >
              ✧ Generate flashcards
            </Link>
          </div>
          <p className="mt-2 text-sm leading-6 text-text-muted">
            Your subject-specific flashcards live here, ready to review
            alongside your notes.
          </p>

          <FlashcardDeckViewer
            sets={subjectFlashcardSets}
            emptyMessage={`No flashcards generated for ${subject.name} yet.`}
          />
        </section>
      </main>
    </div>
  );
}