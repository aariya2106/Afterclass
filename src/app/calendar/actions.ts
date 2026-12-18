"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { isDateKey, isTime, zonedToUtc } from "@/lib/calendar/dates";
import { blocksOverlap, type DeadlineType } from "@/lib/calendar/schedule";

export type ActionResult = { ok: true } | { ok: false; error: string };

const DEADLINE_TYPES: DeadlineType[] = ["assignment", "exam", "project", "other"];
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function text(form: FormData, name: string): string {
  const value = form.get(name);
  return typeof value === "string" ? value.trim() : "";
}

function optionalId(value: string): string | null {
  return UUID.test(value) ? value : null;
}

async function signedIn() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return null;

  const { data: profile } = await supabase
    .from("profiles")
    .select("time_zone")
    .eq("user_id", user.id)
    .maybeSingle();

  return { supabase, user, tz: profile?.time_zone ?? "UTC" };
}

function refresh() {
  revalidatePath("/calendar");
  revalidatePath("/dashboard");
}

const failed = (error: string): ActionResult => ({ ok: false, error });
const saveError = failed("Could not save. Please try again.");

/** Form fields: title, subject_id (optional), type, date (YYYY-MM-DD), time (HH:mm, optional) */
export async function addDeadline(form: FormData): Promise<ActionResult> {
  const session = await signedIn();
  if (!session) return failed("Please sign in again.");

  const title = text(form, "title");
  const type = text(form, "type") as DeadlineType;
  const date = text(form, "date");
  const time = text(form, "time") || "23:59";

  if (!title) return failed("Add a title.");
  if (title.length > 120) return failed("Keep the title under 120 characters.");
  if (!DEADLINE_TYPES.includes(type)) return failed("Choose a type.");
  if (!isDateKey(date)) return failed("Choose a valid date.");
  if (!isTime(time)) return failed("Choose a valid time.");

  const { error } = await session.supabase.from("deadlines").insert({
    user_id: session.user.id,
    title,
    type,
    subject_id: optionalId(text(form, "subject_id")),
    due_time: zonedToUtc(date, time, session.tz).toISOString(),
  });

  if (error) {
    console.error("addDeadline:", error.message);
    return saveError;
  }

  refresh();
  return { ok: true };
}

export async function setDeadlineDone(
  id: string,
  done: boolean
): Promise<ActionResult> {
  const session = await signedIn();
  if (!session || !UUID.test(id)) return failed("Please sign in again.");

  const { error } = await session.supabase
    .from("deadlines")
    .update({ completed_at: done ? new Date().toISOString() : null })
    .eq("id", id)
    .eq("user_id", session.user.id);

  if (error) {
    console.error("setDeadlineDone:", error.message);
    return saveError;
  }

  refresh();
  return { ok: true };
}

export async function deleteDeadline(id: string): Promise<ActionResult> {
  const session = await signedIn();
  if (!session || !UUID.test(id)) return failed("Please sign in again.");

  const { error } = await session.supabase
    .from("deadlines")
    .delete()
    .eq("id", id)
    .eq("user_id", session.user.id);

  if (error) {
    console.error("deleteDeadline:", error.message);
    return saveError;
  }

  refresh();
  return { ok: true };
}

/** Form fields: weekday (1 = Monday ... 7 = Sunday), start (HH:mm), end (HH:mm), subject_id (optional) */
export async function addClassBlock(form: FormData): Promise<ActionResult> {
  const session = await signedIn();
  if (!session) return failed("Please sign in again.");

  const weekday = Number(text(form, "weekday"));
  const start = text(form, "start");
  const end = text(form, "end");

  if (!Number.isInteger(weekday) || weekday < 1 || weekday > 7) {
    return failed("Choose a day.");
  }

  if (!isTime(start) || !isTime(end)) {
    return failed("Choose a start and end time.");
  }

  if (end <= start) {
    return failed("The class must end after it starts.");
  }

  const { data: existing, error: readError } = await session.supabase
    .from("schedule_blocks")
    .select("weekday, start_time, end_time")
    .eq("user_id", session.user.id)
    .eq("weekday", weekday);

  if (readError) {
    console.error("addClassBlock:", readError.message);
    return saveError;
  }

  const slot = { weekday, start_time: start, end_time: end };

  if ((existing ?? []).some((block) => blocksOverlap(block, slot))) {
    return failed("That overlaps another class on the same day.");
  }

  const { error } = await session.supabase.from("schedule_blocks").insert({
    user_id: session.user.id,
    weekday,
    start_time: start,
    end_time: end,
    subject_id: optionalId(text(form, "subject_id")),
  });

  if (error) {
    console.error("addClassBlock:", error.message);
    return saveError;
  }

  refresh();
  return { ok: true };
}

export async function deleteClassBlock(id: string): Promise<ActionResult> {
  const session = await signedIn();
  if (!session || !UUID.test(id)) return failed("Please sign in again.");

  const { error } = await session.supabase
    .from("schedule_blocks")
    .delete()
    .eq("id", id)
    .eq("user_id", session.user.id);

  if (error) {
    console.error("deleteClassBlock:", error.message);
    return saveError;
  }

  refresh();
  return { ok: true };
}
