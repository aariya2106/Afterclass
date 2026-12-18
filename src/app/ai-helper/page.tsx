import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { loadStudentStudyContext } from "@/lib/ai/context";
import type { PlanBlock, SourceRef } from "@/lib/ai/schemas";
import type { FlashcardSetWithCards } from "@/components/FlashcardDeckViewer";
import AIHelperClient, {
  type ChatMessageItem,
  type SubjectFileItem,
} from "./ai-helper-client";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function AIHelperPage({
  searchParams,
}: {
  searchParams: Promise<{ subject?: string; tab?: string }>;
}) {
  const sp = await searchParams;
  const supabase = await createClient();

  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    redirect("/login");
  }

  const initialSubjectId =
    sp.subject && UUID.test(sp.subject) ? sp.subject : "";
  const initialTab = sp.tab === "flashcards" ? "flashcards" : "chat";

  const context = await loadStudentStudyContext(
    supabase,
    user.id,
    initialSubjectId || null
  );

  const [messagesRes, setsRes, cardsRes, filesRes] = await Promise.all([
    supabase
      .from("ai_messages")
      .select("id, role, content, subject_id, plan_blocks, sources, created_at")
      .eq("user_id", user.id)
      .order("created_at", { ascending: true })
      .limit(50),

    supabase
      .from("flashcard_sets")
      .select("id, subject_id, title, source_summary, created_at")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(12),

    supabase
      .from("flashcards")
      .select("id, set_id, subject_id, front, back, position, mastered")
      .eq("user_id", user.id)
      .order("position", { ascending: true }),

    supabase
      .from("files")
      .select("id, subject_id, original_name, mime_type")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(40),
  ]);

  const migrationNeeded = Boolean(
    messagesRes.error || setsRes.error || cardsRes.error
  );

  const subjectMap = new Map(context.subjects.map((s) => [s.id, s.name]));

  const initialMessages: ChatMessageItem[] = (messagesRes.data ?? []).map(
    (msg) => ({
      id: msg.id,
      role: msg.role as "user" | "assistant",
      content: msg.content,
      subject_id: msg.subject_id,
      plan_blocks: Array.isArray(msg.plan_blocks)
        ? (msg.plan_blocks as PlanBlock[])
        : null,
      sources: Array.isArray(msg.sources) ? (msg.sources as SourceRef[]) : null,
      created_at: msg.created_at,
    })
  );

  const cardsBySet = new Map<string, FlashcardSetWithCards["cards"]>();
  for (const card of cardsRes.data ?? []) {
    const existing = cardsBySet.get(card.set_id) ?? [];
    existing.push(card);
    cardsBySet.set(card.set_id, existing);
  }

  const initialFlashcardSets: FlashcardSetWithCards[] = (setsRes.data ?? []).map(
    (set) => ({
      id: set.id,
      subject_id: set.subject_id,
      subject_name: subjectMap.get(set.subject_id) ?? null,
      title: set.title,
      source_summary: set.source_summary,
      created_at: set.created_at,
      cards: cardsBySet.get(set.id) ?? [],
    })
  );

  const files: SubjectFileItem[] = (filesRes.data ?? []).map((f) => ({
    id: f.id,
    subject_id: f.subject_id,
    original_name: f.original_name,
    mime_type: f.mime_type,
  }));

  return (
    <AIHelperClient
      studentName={context.studentName}
      subjects={context.subjects}
      files={files}
      deadlineAlerts={context.deadlineAlerts}
      initialMessages={initialMessages}
      initialFlashcardSets={initialFlashcardSets}
      initialUsage={context.usage}
      initialSubjectId={initialSubjectId}
      initialTab={initialTab}
      geminiConfigured={Boolean(process.env.GEMINI_API_KEY?.trim())}
      migrationNeeded={migrationNeeded}
    />
  );
}
