"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function deleteSubject(subjectId: string): Promise<
  { ok: true } | { ok: false; error: string }
> {
  if (!UUID.test(subjectId)) {
    return { ok: false, error: "Invalid subject." };
  }

  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { ok: false, error: "Please sign in again." };

  const { data: subject } = await supabase
    .from("subjects")
    .select("id")
    .eq("id", subjectId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (!subject) return { ok: false, error: "Subject not found." };

  const { data: files, error: filesError } = await supabase
    .from("files")
    .select("storage_path")
    .eq("subject_id", subjectId)
    .eq("user_id", user.id);

  if (filesError) {
    console.error("deleteSubject files:", filesError.message);
    return { ok: false, error: "Could not retrieve subject files." };
  }

  const paths = (files ?? []).map((file) => file.storage_path);

  if (paths.length > 0) {
    const { error: storageError } = await supabase.storage
      .from("student-files")
      .remove(paths);

    if (storageError) {
      console.error("deleteSubject storage:", storageError.message);
      return { ok: false, error: "Could not remove uploaded files. Subject was not deleted." };
    }
  }

  const { error: deleteError } = await supabase
    .from("subjects")
    .delete()
    .eq("id", subjectId)
    .eq("user_id", user.id);

  if (deleteError) {
    console.error("deleteSubject database:", deleteError.message);
    return { ok: false, error: "Could not delete the subject record." };
  }

  revalidatePath("/subjects");
  revalidatePath("/dashboard");

  return { ok: true };
}