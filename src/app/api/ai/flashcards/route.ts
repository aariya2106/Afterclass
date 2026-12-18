import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { loadStudentStudyContext } from "@/lib/ai/context";
import {
  GeminiApiError,
  GeminiConfigError,
  generateFlashcardSet,
} from "@/lib/ai/gemini";
import { loadSubjectMaterialParts } from "@/lib/ai/materials";
import { DAILY_FLASHCARD_SET_LIMIT } from "@/lib/ai/schemas";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "Please sign in to generate flashcards." },
        { status: 401 }
      );
    }

    const body = (await request.json().catch(() => null)) as {
      subjectId?: unknown;
      topic?: unknown;
      cardCount?: unknown;
      fileIds?: unknown;
    } | null;

    const subjectId =
      typeof body?.subjectId === "string" ? body.subjectId : "";
    if (!UUID.test(subjectId)) {
      return NextResponse.json(
        { error: "Choose a valid subject first." },
        { status: 400 }
      );
    }

    const topic =
      typeof body?.topic === "string" ? body.topic.trim().slice(0, 500) : "";

    const rawCount = Number(body?.cardCount);
    const cardCount = Number.isFinite(rawCount)
      ? Math.min(20, Math.max(3, Math.round(rawCount)))
      : 8;

    const fileIds = Array.isArray(body?.fileIds)
      ? body.fileIds.filter(
          (id): id is string => typeof id === "string" && UUID.test(id)
        )
      : undefined;

    const { data: subject } = await supabase
      .from("subjects")
      .select("id, name")
      .eq("id", subjectId)
      .eq("user_id", user.id)
      .maybeSingle();

    if (!subject) {
      return NextResponse.json({ error: "Subject not found." }, { status: 404 });
    }

    const context = await loadStudentStudyContext(supabase, user.id, subjectId);

    if (context.usage.flashcardSetsToday >= DAILY_FLASHCARD_SET_LIMIT) {
      return NextResponse.json(
        {
          error: `You've reached today's limit of ${DAILY_FLASHCARD_SET_LIMIT} flashcard sets.`,
        },
        { status: 429 }
      );
    }

    const materialBundle = await loadSubjectMaterialParts(supabase, user.id, {
      subjectId,
      fileIds,
      maxFiles: 5,
    });

    const generated = await generateFlashcardSet({
      subjectName: subject.name,
      topicOrInstructions: topic,
      cardCount,
      materialParts: materialBundle.parts,
      materialNames: materialBundle.sources.map((s) => s.name),
    });

    const { data: savedSet, error: setError } = await supabase
      .from("flashcard_sets")
      .insert({
        user_id: user.id,
        subject_id: subject.id,
        title: generated.title,
        source_summary: generated.sourceSummary || null,
      })
      .select("id, subject_id, title, source_summary, created_at")
      .single();

    if (setError || !savedSet) {
      console.error("Failed to save flashcard set:", setError?.message);
      return NextResponse.json(
        { error: "Could not save the flashcard set. Please check database migrations." },
        { status: 500 }
      );
    }

    const cardRows = generated.cards.map((card, index) => ({
      user_id: user.id,
      set_id: savedSet.id,
      subject_id: subject.id,
      front: card.front,
      back: card.back,
      position: index,
    }));

    const { data: savedCards, error: cardsError } = await supabase
      .from("flashcards")
      .insert(cardRows)
      .select("id, set_id, subject_id, front, back, position, mastered, created_at")
      .order("position", { ascending: true });

    if (cardsError) {
      console.error("Failed to save flashcards:", cardsError.message);
      await supabase.from("flashcard_sets").delete().eq("id", savedSet.id);
      return NextResponse.json(
        { error: "Could not save generated flashcards." },
        { status: 500 }
      );
    }

    return NextResponse.json({
      set: savedSet,
      cards: savedCards ?? [],
      sources: materialBundle.sources,
      usage: {
        chatMessagesToday: context.usage.chatMessagesToday,
        flashcardSetsToday: context.usage.flashcardSetsToday + 1,
      },
    });
  } catch (error) {
    if (error instanceof GeminiConfigError) {
      return NextResponse.json({ error: error.message }, { status: 503 });
    }
    if (error instanceof GeminiApiError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }

    console.error("POST /api/ai/flashcards failed:", error);
    return NextResponse.json(
      { error: "Could not generate flashcards right now. Please try again." },
      { status: 502 }
    );
  }
}
