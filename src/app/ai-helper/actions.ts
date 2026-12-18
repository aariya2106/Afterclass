"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { localDateKey } from "@/lib/calendar/dates";
import type { PlanBlock } from "@/lib/ai/schemas";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type AddTasksResult =
  | { ok: true; count: number }
  | { ok: false; error: string };

export async function addPlanBlocksToTasks(
  blocks: PlanBlock[]
): Promise<AddTasksResult> {
  if (!Array.isArray(blocks) || blocks.length === 0) {
    return { ok: false, error: "No study blocks to add." };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { ok: false, error: "Please sign in again." };
  }

  const [{ data: profile }, { data: subjects }] = await Promise.all([
    supabase
      .from("profiles")
      .select("time_zone")
      .eq("user_id", user.id)
      .maybeSingle(),
    supabase.from("subjects").select("id").eq("user_id", user.id),
  ]);

  const validSubjectIds = new Set((subjects ?? []).map((s) => s.id));
  const todayKey = localDateKey(new Date(), profile?.time_zone ?? "UTC");

  const rows = blocks
    .map((block) => {
      const title = typeof block.title === "string" ? block.title.trim() : "";
      if (!title) return null;
      const estimate = Math.min(
        1440,
        Math.max(1, Math.round(Number(block.estimate) || 25))
      );
      const subjectId =
        block.subject_id && validSubjectIds.has(block.subject_id)
          ? block.subject_id
          : null;

      return {
        user_id: user.id,
        subject_id: subjectId,
        title: title.slice(0, 200),
        estimate,
        due_date: todayKey,
        status: "pending",
      };
    })
    .filter((row): row is NonNullable<typeof row> => row !== null)
    .slice(0, 8);

  if (rows.length === 0) {
    return { ok: false, error: "No valid study blocks to add." };
  }

  const { error } = await supabase.from("tasks").insert(rows);

  if (error) {
    console.error("addPlanBlocksToTasks:", error.message);
    return { ok: false, error: "Could not add tasks right now." };
  }

  revalidatePath("/study");
  revalidatePath("/dashboard");
  revalidatePath("/ai-helper");

  return { ok: true, count: rows.length };
}

export async function toggleFlashcardMastered(
  cardId: string,
  mastered: boolean
): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!UUID.test(cardId)) {
    return { ok: false, error: "Invalid flashcard." };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { ok: false, error: "Please sign in again." };
  }

  const { data: card, error } = await supabase
    .from("flashcards")
    .update({
      mastered,
      last_reviewed_at: new Date().toISOString(),
    })
    .eq("id", cardId)
    .eq("user_id", user.id)
    .select("subject_id")
    .maybeSingle();

  if (error || !card) {
    return { ok: false, error: "Could not update flashcard." };
  }

  if (mastered) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("time_zone")
      .eq("user_id", user.id)
      .maybeSingle();

    const todayKey = localDateKey(new Date(), profile?.time_zone ?? "UTC");
    const { data: existingDay } = await supabase
      .from("activity_days")
      .select("tasks, study_minutes, cards")
      .eq("user_id", user.id)
      .eq("date", todayKey)
      .maybeSingle();

    await supabase.from("activity_days").upsert(
      {
        user_id: user.id,
        date: todayKey,
        app_opened: true,
        tasks: existingDay?.tasks ?? 0,
        study_minutes: existingDay?.study_minutes ?? 0,
        cards: (existingDay?.cards ?? 0) + 1,
      },
      { onConflict: "user_id,date" }
    );
  }

  revalidatePath(`/subjects/${card.subject_id}`);
  revalidatePath("/ai-helper");
  revalidatePath("/dashboard");
  revalidatePath("/progress");

  return { ok: true };
}

export async function deleteFlashcardSet(
  setId: string,
  subjectId?: string
): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!UUID.test(setId)) {
    return { ok: false, error: "Invalid flashcard set." };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { ok: false, error: "Please sign in again." };
  }

  const { error } = await supabase
    .from("flashcard_sets")
    .delete()
    .eq("id", setId)
    .eq("user_id", user.id);

  if (error) {
    return { ok: false, error: "Could not delete flashcard set." };
  }

  if (subjectId && UUID.test(subjectId)) {
    revalidatePath(`/subjects/${subjectId}`);
  }
  revalidatePath("/ai-helper");

  return { ok: true };
}
