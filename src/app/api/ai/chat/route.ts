import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { loadStudentStudyContext } from "@/lib/ai/context";
import {
  GeminiApiError,
  GeminiConfigError,
  generateStudyChatReply,
} from "@/lib/ai/gemini";
import { loadSubjectMaterialParts } from "@/lib/ai/materials";
import { DAILY_CHAT_LIMIT } from "@/lib/ai/schemas";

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
        { error: "Please sign in to use AfterClass AI." },
        { status: 401 }
      );
    }

    const body = (await request.json().catch(() => null)) as {
      message?: unknown;
      subjectId?: unknown;
      fileIds?: unknown;
    } | null;

    const message =
      typeof body?.message === "string" ? body.message.trim() : "";

    if (!message || message.length > 4000) {
      return NextResponse.json(
        { error: "Enter a message between 1 and 4,000 characters." },
        { status: 400 }
      );
    }

    const subjectId =
      typeof body?.subjectId === "string" && UUID.test(body.subjectId)
        ? body.subjectId
        : null;

    const fileIds = Array.isArray(body?.fileIds)
      ? body.fileIds.filter(
          (id): id is string => typeof id === "string" && UUID.test(id)
        )
      : undefined;

    const context = await loadStudentStudyContext(supabase, user.id, subjectId);

    if (context.usage.chatMessagesToday >= DAILY_CHAT_LIMIT) {
      return NextResponse.json(
        {
          error: `You've reached today's limit of ${DAILY_CHAT_LIMIT} chat messages.`,
        },
        { status: 429 }
      );
    }

    const [{ data: historyRows }, materialBundle] = await Promise.all([
      supabase
        .from("ai_messages")
        .select("role, content")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(10),

      loadSubjectMaterialParts(supabase, user.id, {
        subjectId,
        fileIds,
        maxFiles: 4,
      }),
    ]);

    const history = (historyRows ?? []).reverse().map((row) => ({
      role: row.role as "user" | "assistant",
      content: row.content,
    }));

    const aiResult = await generateStudyChatReply({
      userMessage: message,
      history,
      studentContext: context.contextPrompt,
      subjects: context.subjects,
      materialParts: materialBundle.parts,
    });

    const sourceRefs =
      aiResult.citedSources.length > 0
        ? aiResult.citedSources.map((name) => {
            const matched = materialBundle.sources.find(
              (s) => s.name.toLowerCase() === name.toLowerCase()
            );
            return matched
              ? { file_id: matched.file_id, name: matched.name, folder: matched.folder }
              : { name };
          })
        : materialBundle.sources
            .filter((s) => s.mode !== "metadata_only")
            .map((s) => ({
              file_id: s.file_id,
              name: s.name,
              folder: s.folder,
            }));

    const { data: savedUserMsg, error: userInsertError } = await supabase
      .from("ai_messages")
      .insert({
        user_id: user.id,
        subject_id: subjectId,
        role: "user",
        content: message,
      })
      .select("id, role, content, subject_id, plan_blocks, sources, created_at")
      .single();

    if (userInsertError) {
      console.error("Failed to save user AI message:", userInsertError.message);
      return NextResponse.json(
        { error: "Could not save your message. Please run the latest database migration." },
        { status: 500 }
      );
    }

    const { data: savedAssistantMsg, error: assistantInsertError } =
      await supabase
        .from("ai_messages")
        .insert({
          user_id: user.id,
          subject_id: subjectId,
          role: "assistant",
          content: aiResult.reply,
          plan_blocks:
            aiResult.planBlocks.length > 0 ? aiResult.planBlocks : null,
          sources: sourceRefs.length > 0 ? sourceRefs : null,
        })
        .select("id, role, content, subject_id, plan_blocks, sources, created_at")
        .single();

    if (assistantInsertError) {
      console.error(
        "Failed to save assistant AI message:",
        assistantInsertError.message
      );
      return NextResponse.json(
        { error: "Could not save the AI reply." },
        { status: 500 }
      );
    }

    return NextResponse.json({
      userMessage: savedUserMsg,
      assistantMessage: savedAssistantMsg,
      usage: {
        chatMessagesToday: context.usage.chatMessagesToday + 1,
        flashcardSetsToday: context.usage.flashcardSetsToday,
      },
    });
  } catch (error) {
    if (error instanceof GeminiConfigError) {
      return NextResponse.json({ error: error.message }, { status: 503 });
    }
    if (error instanceof GeminiApiError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }

    console.error("POST /api/ai/chat failed:", error);
    return NextResponse.json(
      { error: "AfterClass AI could not respond right now. Please try again." },
      { status: 502 }
    );
  }
}

export async function DELETE() {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { error } = await supabase
    .from("ai_messages")
    .delete()
    .eq("user_id", user.id);

  if (error) {
    console.error("DELETE /api/ai/chat failed:", error.message);
    return NextResponse.json(
      { error: "Could not clear chat history." },
      { status: 500 }
    );
  }

  return NextResponse.json({ ok: true });
}
