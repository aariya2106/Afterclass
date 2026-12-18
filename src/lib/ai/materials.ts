import JSZip from "jszip";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Part } from "@google/genai";

const DOCX_MIME =
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
const PPTX_MIME =
  "application/vnd.openxmlformats-officedocument.presentationml.presentation";

const INLINE_MIMES = new Set([
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp",
]);

const MAX_INLINE_FILE_BYTES = 4 * 1024 * 1024;
const MAX_OFFICE_FILE_BYTES = 20 * 1024 * 1024;
const MAX_TOTAL_BYTES = 8 * 1024 * 1024;
const MAX_TEXT_CHARS_PER_FILE = 18000;

export type LoadedMaterialSource = {
  file_id: string;
  name: string;
  folder: string;
  mode: "inline" | "text" | "metadata_only";
};

export function decodeXmlEntities(input: string): string {
  return input
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, dec) => {
      const code = Number(dec);
      return Number.isFinite(code) ? String.fromCodePoint(code) : "";
    });
}

export function stripXmlTags(xml: string): string {
  const withBreaks = xml
    .replace(/<\/(w:p|a:p|p|br|tr|div)>/gi, "\n")
    .replace(/<\/(w:tc|a:t|td|th)>/gi, " ");
  const stripped = withBreaks.replace(/<[^>]+>/g, "");
  return decodeXmlEntities(stripped)
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .replace(/[ \t]{2,}/g, " ")
    .trim();
}

export function truncateText(text: string, maxChars = MAX_TEXT_CHARS_PER_FILE): string {
  if (text.length <= maxChars) return text;
  return `${text.slice(0, maxChars)}\n...[truncated]`;
}

export async function extractOfficeXmlText(
  buffer: ArrayBuffer | Uint8Array,
  mimeType: string
): Promise<string> {
  const zip = await JSZip.loadAsync(buffer);

  if (mimeType === DOCX_MIME) {
    const docEntry = zip.file("word/document.xml");
    if (!docEntry) return "";
    const xml = await docEntry.async("string");
    return stripXmlTags(xml);
  }

  if (mimeType === PPTX_MIME) {
    const slideNames = Object.keys(zip.files)
      .filter((name) => /^ppt\/slides\/slide\d+\.xml$/i.test(name))
      .sort((a, b) => {
        const numA = Number(a.match(/slide(\d+)\.xml/i)?.[1] ?? 0);
        const numB = Number(b.match(/slide(\d+)\.xml/i)?.[1] ?? 0);
        return numA - numB;
      });

    const slides: string[] = [];
    for (const name of slideNames) {
      const xml = await zip.file(name)?.async("string");
      if (!xml) continue;
      const text = stripXmlTags(xml);
      if (text) {
        const slideNum = name.match(/slide(\d+)\.xml/i)?.[1] ?? "";
        slides.push(`Slide ${slideNum}: ${text}`);
      }
    }
    return slides.join("\n\n");
  }

  return "";
}

export async function loadSubjectMaterialParts(
  supabase: SupabaseClient,
  userId: string,
  options: {
    subjectId?: string | null;
    fileIds?: string[];
    maxFiles?: number;
  } = {}
): Promise<{ parts: Part[]; sources: LoadedMaterialSource[] }> {
  const maxFiles = options.maxFiles ?? 4;

  let query = supabase
    .from("files")
    .select("id, subject_id, folder_id, original_name, storage_path, mime_type, size_bytes")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(maxFiles);

  if (options.subjectId) {
    query = query.eq("subject_id", options.subjectId);
  }

  if (options.fileIds && options.fileIds.length > 0) {
    query = query.in("id", options.fileIds);
  }

  const [{ data: files }, { data: folders }] = await Promise.all([
    query,
    supabase.from("folders").select("id, name").eq("user_id", userId),
  ]);

  if (!files || files.length === 0) {
    return { parts: [], sources: [] };
  }

  const folderMap = new Map((folders ?? []).map((f) => [f.id, f.name]));
  const parts: Part[] = [];
  const sources: LoadedMaterialSource[] = [];
  let totalBytes = 0;

  for (const file of files) {
    const folderName = folderMap.get(file.folder_id) ?? "Materials";
    const sizeBytes = Number(file.size_bytes ?? 0);

    const isTextExtractable =
      file.mime_type === "text/plain" ||
      file.mime_type === DOCX_MIME ||
      file.mime_type === PPTX_MIME;

    const canDownload = isTextExtractable
      ? sizeBytes > 0 && sizeBytes <= MAX_OFFICE_FILE_BYTES
      : sizeBytes > 0 &&
        sizeBytes <= MAX_INLINE_FILE_BYTES &&
        totalBytes + sizeBytes <= MAX_TOTAL_BYTES;

    if (!canDownload) {
      sources.push({
        file_id: file.id,
        name: file.original_name,
        folder: folderName,
        mode: "metadata_only",
      });
      continue;
    }

    const { data: blob, error } = await supabase.storage
      .from("student-files")
      .download(file.storage_path);

    if (error || !blob) {
      sources.push({
        file_id: file.id,
        name: file.original_name,
        folder: folderName,
        mode: "metadata_only",
      });
      continue;
    }

    if (file.mime_type === "text/plain") {
      const rawText = await blob.text();
      const text = truncateText(rawText.trim());
      if (text) {
        parts.push({
          text: `[Source file: ${file.original_name} (${folderName})]\n${text}`,
        });
        sources.push({
          file_id: file.id,
          name: file.original_name,
          folder: folderName,
          mode: "text",
        });
      }
      continue;
    }

    if (file.mime_type === DOCX_MIME || file.mime_type === PPTX_MIME) {
      try {
        const buffer = await blob.arrayBuffer();
        const extracted = truncateText(
          await extractOfficeXmlText(buffer, file.mime_type)
        );
        if (extracted) {
          parts.push({
            text: `[Source file: ${file.original_name} (${folderName})]\n${extracted}`,
          });
          sources.push({
            file_id: file.id,
            name: file.original_name,
            folder: folderName,
            mode: "text",
          });
          continue;
        }
      } catch (err) {
        console.warn("Failed to extract office file text:", err);
      }
    }

    if (INLINE_MIMES.has(file.mime_type)) {
      totalBytes += sizeBytes;
      const arrayBuffer = await blob.arrayBuffer();
      const base64 = Buffer.from(arrayBuffer).toString("base64");
      parts.push({
        text: `[Attached study file: ${file.original_name} (${folderName})]`,
      });
      parts.push({
        inlineData: {
          mimeType: file.mime_type,
          data: base64,
        },
      });
      sources.push({
        file_id: file.id,
        name: file.original_name,
        folder: folderName,
        mode: "inline",
      });
      continue;
    }

    sources.push({
      file_id: file.id,
      name: file.original_name,
      folder: folderName,
      mode: "metadata_only",
    });
  }

  return { parts, sources };
}
