"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { extractMaterialText } from "@/lib/ai/gemini";
import {
  extractOfficeXmlText,
  truncateText,
} from "@/lib/ai/materials";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_SIZE = 20 * 1024 * 1024;

const ALLOWED_TYPES = new Set([
  "application/pdf",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  "text/plain",
  "image/jpeg",
  "image/png",
  "image/webp",
]);

export type UploadResult =
  | {
      ok: true;
      processingStatus: "completed" | "failed";
      message?: string;
    }
  | { ok: false; error: string };

export async function uploadSubjectMaterial(
  form: FormData
): Promise<UploadResult> {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return { ok: false, error: "Please sign in again." };

  const subjectId = String(form.get("subjectId") ?? "");
  const folderId = String(form.get("folderId") ?? "");
  const file = form.get("file");

  if (!UUID.test(subjectId) || !UUID.test(folderId)) {
    return { ok: false, error: "Invalid subject or folder." };
  }

  if (!(file instanceof File) || file.size === 0) {
    return { ok: false, error: "Choose a file first." };
  }

  if (file.size > MAX_SIZE) {
    return { ok: false, error: "Files must be 20 MB or smaller." };
  }

  if (!ALLOWED_TYPES.has(file.type)) {
    return {
      ok: false,
      error: "Unsupported file type. Use PDF, DOCX, PPTX, TXT, JPG, PNG or WEBP.",
    };
  }

  const { data: subject } = await supabase
    .from("subjects")
    .select("id")
    .eq("id", subjectId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (!subject) {
    return { ok: false, error: "Subject not found." };
  }

  const { data: folder } = await supabase
    .from("folders")
    .select("id")
    .eq("id", folderId)
    .eq("subject_id", subjectId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (!folder) {
    return { ok: false, error: "Folder not found." };
  }

  const safeName = file.name
    .replace(/[^a-zA-Z0-9._-]/g, "_")
    .slice(-180);

  const storagePath =
    `${user.id}/${subjectId}/${folderId}/${crypto.randomUUID()}-${safeName}`;

  const { error: uploadError } = await supabase.storage
    .from("student-files")
    .upload(storagePath, file, {
      contentType: file.type,
      upsert: false,
    });

  if (uploadError) {
    console.error("uploadSubjectMaterial storage:", uploadError.message);
    return { ok: false, error: "Upload failed. Please try again." };
  }

  const { data: fileRecord, error: insertError } = await supabase
    .from("files")
    .insert({
      user_id: user.id,
      subject_id: subjectId,
      folder_id: folderId,
      original_name: file.name.slice(0, 255),
      storage_path: storagePath,
      mime_type: file.type,
      size_bytes: file.size,
      processing_status: "processing",
    })
    .select("id")
    .single();

  if (insertError || !fileRecord) {
    console.error("uploadSubjectMaterial database:", insertError?.message);

    await supabase.storage
      .from("student-files")
      .remove([storagePath]);

    return { ok: false, error: "Could not save the file record." };
  }

  try {
    let extractedText = "";

    if (file.type === "text/plain") {
      extractedText = await file.text();
    } else if (
      file.type === "application/vnd.openxmlformats-officedocument.wordprocessingml.document" ||
      file.type === "application/vnd.openxmlformats-officedocument.presentationml.presentation"
    ) {
      extractedText = await extractOfficeXmlText(
        await file.arrayBuffer(),
        file.type
      );
    } else {
      extractedText = await extractMaterialText(
        file.type,
        await file.arrayBuffer()
      );
    }

    extractedText = truncateText(extractedText.trim());

    if (!extractedText) {
      throw new Error("No readable text could be extracted from this file.");
    }

    const { error: updateError } = await supabase
      .from("files")
      .update({
        extracted_text: extractedText,
        processing_status: "completed",
      })
      .eq("id", fileRecord.id)
      .eq("user_id", user.id);

    if (updateError) {
      throw new Error("Could not save the extracted text.");
    }
  } catch (error) {
    console.error("Material processing failed:", error);

    const { error: statusError } = await supabase
      .from("files")
      .update({ processing_status: "failed" })
      .eq("id", fileRecord.id)
      .eq("user_id", user.id);

    if (statusError) {
      console.error("Could not update processing status:", statusError.message);
    }

    revalidatePath("/subjects");
    revalidatePath(`/subjects/${subjectId}`);

    const knownError =
      error instanceof Error &&
      ["GeminiApiError", "GeminiConfigError"].includes(error.name);

    const message =
      error instanceof Error &&
      (
        knownError ||
        error.message.includes("4 MB") ||
        error.message.includes("No readable text")
      )
        ? error.message
        : "The file was uploaded, but its text could not be extracted.";

    return {
      ok: true,
      processingStatus: "failed",
      message,
    };
  }

  revalidatePath("/subjects");
  revalidatePath(`/subjects/${subjectId}`);

  return {
    ok: true,
    processingStatus: "completed",
  };
}