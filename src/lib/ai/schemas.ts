export const DAILY_CHAT_LIMIT = 20;
export const DAILY_FLASHCARD_SET_LIMIT = 5;

export type SubjectSummary = {
  id: string;
  name: string;
  strength?: string | null;
  goal_percentage?: number | null;
};

export type PlanBlock = {
  title: string;
  estimate: number;
  subject_id: string | null;
  subject_name: string | null;
};

export type SourceRef = {
  file_id?: string;
  name: string;
  folder?: string;
};

export type ParsedChatResult = {
  reply: string;
  planBlocks: PlanBlock[];
  citedSources: string[];
};

export type GeneratedFlashcard = {
  front: string;
  back: string;
};

export type ParsedFlashcardsResult = {
  title: string;
  sourceSummary: string;
  cards: GeneratedFlashcard[];
};

export function stripCodeFences(raw: string): string {
  const trimmed = raw.trim();
  const match = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  return match ? match[1].trim() : trimmed;
}

export function matchSubjectId(
  subjectName: string | null | undefined,
  subjects: SubjectSummary[]
): { id: string | null; name: string | null } {
  if (!subjectName) return { id: null, name: null };
  const target = subjectName.trim().toLowerCase();
  if (!target) return { id: null, name: null };

  const exact = subjects.find((s) => s.name.trim().toLowerCase() === target);
  if (exact) return { id: exact.id, name: exact.name };

  const partial = subjects.find(
    (s) =>
      s.name.trim().toLowerCase().includes(target) ||
      target.includes(s.name.trim().toLowerCase())
  );
  if (partial) return { id: partial.id, name: partial.name };

  return { id: null, name: subjectName.trim().slice(0, 100) };
}

export function sanitizePlanBlocks(
  raw: unknown,
  subjects: SubjectSummary[]
): PlanBlock[] {
  if (!Array.isArray(raw)) return [];

  const blocks: PlanBlock[] = [];

  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const record = item as Record<string, unknown>;
    const rawTitle = typeof record.title === "string" ? record.title.trim() : "";
    if (!rawTitle) continue;

    const rawEstimate = Number(record.estimate);
    const estimate = Number.isFinite(rawEstimate)
      ? Math.min(240, Math.max(5, Math.round(rawEstimate)))
      : 25;

    const rawSubject =
      typeof record.subjectName === "string"
        ? record.subjectName
        : typeof record.subject_name === "string"
          ? record.subject_name
          : null;

    const matched = matchSubjectId(rawSubject, subjects);

    blocks.push({
      title: rawTitle.slice(0, 200),
      estimate,
      subject_id: matched.id,
      subject_name: matched.name,
    });

    if (blocks.length >= 8) break;
  }

  return blocks;
}

export function parseChatResponseJson(
  rawText: string,
  subjects: SubjectSummary[]
): ParsedChatResult {
  const cleaned = stripCodeFences(rawText);

  try {
    const parsed = JSON.parse(cleaned) as Record<string, unknown>;
    const reply =
      typeof parsed.reply === "string" && parsed.reply.trim()
        ? parsed.reply.trim().slice(0, 20000)
        : "Here is a study recommendation based on your workspace.";

    const planBlocks = sanitizePlanBlocks(parsed.planBlocks, subjects);
    const citedSources = Array.isArray(parsed.citedSources)
      ? parsed.citedSources
          .filter((item): item is string => typeof item === "string" && item.trim().length > 0)
          .map((item) => item.trim().slice(0, 200))
          .slice(0, 10)
      : [];

    return { reply, planBlocks, citedSources };
  } catch {
    return {
      reply: rawText.trim().slice(0, 20000) || "I could not generate a response.",
      planBlocks: [],
      citedSources: [],
    };
  }
}

export function sanitizeFlashcards(
  raw: unknown,
  maxCards = 20
): GeneratedFlashcard[] {
  if (!Array.isArray(raw)) return [];

  const seen = new Set<string>();
  const cards: GeneratedFlashcard[] = [];

  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const record = item as Record<string, unknown>;
    const front = typeof record.front === "string" ? record.front.trim() : "";
    const back = typeof record.back === "string" ? record.back.trim() : "";

    if (!front || !back) continue;

    const normalizedKey = front.toLowerCase();
    if (seen.has(normalizedKey)) continue;
    seen.add(normalizedKey);

    cards.push({
      front: front.slice(0, 1000),
      back: back.slice(0, 4000),
    });

    if (cards.length >= maxCards) break;
  }

  return cards;
}

export function parseFlashcardsResponseJson(
  rawText: string,
  fallbackTitle: string,
  maxCards = 20
): ParsedFlashcardsResult {
  const cleaned = stripCodeFences(rawText);
  const parsed = JSON.parse(cleaned) as Record<string, unknown>;

  const title =
    typeof parsed.title === "string" && parsed.title.trim()
      ? parsed.title.trim().slice(0, 200)
      : fallbackTitle.slice(0, 200);

  const sourceSummary =
    typeof parsed.sourceSummary === "string"
      ? parsed.sourceSummary.trim().slice(0, 500)
      : "";

  const cards = sanitizeFlashcards(parsed.cards, maxCards);
  if (cards.length === 0) {
    throw new Error("The AI did not return any valid flashcards.");
  }

  return { title, sourceSummary, cards };
}
