import "server-only";
import { GoogleGenAI, Type, type Content, type Part } from "@google/genai";
import {
  parseChatResponseJson,
  parseFlashcardsResponseJson,
  type ParsedChatResult,
  type ParsedFlashcardsResult,
  type SubjectSummary,
} from "./schemas";

const DEFAULT_MODEL = "gemini-3.5-flash-lite";
const FALLBACK_MODELS = ["gemini-3.5-flash-lite", "gemini-3.5-flash"];

export class GeminiConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "GeminiConfigError";
  }
}

export class GeminiApiError extends Error {
  status: number;
  constructor(message: string, status = 502) {
    super(message);
    this.name = "GeminiApiError";
    this.status = status;
  }
}

function getGeminiClient(): { ai: GoogleGenAI; model: string } {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new GeminiConfigError(
      "GEMINI_API_KEY is not configured. Add GEMINI_API_KEY to .env.local and restart the dev server."
    );
  }

  const model = process.env.GEMINI_MODEL?.trim() || DEFAULT_MODEL;
  return { ai: new GoogleGenAI({ apiKey }), model };
}

function extractGeminiStatus(err: unknown): number {
  if (!err || typeof err !== "object") return 502;
  const record = err as { status?: unknown; code?: unknown };
  const status = Number(record.status ?? record.code);
  return Number.isFinite(status) && status >= 400 ? status : 502;
}

function formatGeminiError(err: unknown): GeminiApiError {
  const status = extractGeminiStatus(err);
  const rawMessage = err instanceof Error ? err.message : String(err ?? "");

  if (status === 400 && /API key/i.test(rawMessage)) {
    return new GeminiApiError("Your GEMINI_API_KEY appears invalid. Check .env.local.", 400);
  }
  if (status === 401 || status === 403) {
    return new GeminiApiError("Gemini API rejected your key or permissions. Check GEMINI_API_KEY.", status);
  }
  if (status === 429) {
    return new GeminiApiError("Gemini API rate limit reached. Wait a moment and try again.", 429);
  }
  if (status === 404) {
    return new GeminiApiError("Configured Gemini model was not found. Check GEMINI_MODEL in .env.local.", 502);
  }

  return new GeminiApiError("AfterClass AI encountered an upstream error. Please try again.", 502);
}

async function generateWithFallback(
  ai: GoogleGenAI,
  primaryModel: string,
  params: Omit<Parameters<GoogleGenAI["models"]["generateContent"]>[0], "model">
) {
  const candidates = Array.from(new Set([primaryModel, ...FALLBACK_MODELS]));
  let lastError: unknown;

  for (let i = 0; i < candidates.length; i++) {
    const model = candidates[i];
    try {
      return await ai.models.generateContent({ model, ...params });
    } catch (err) {
      lastError = err;
      const status = extractGeminiStatus(err);
      const retryable = status === 404 || status === 429 || status === 503;
      if (!retryable || i === candidates.length - 1) {
        throw formatGeminiError(err);
      }
      console.warn(`Gemini model ${model} failed (${status}), trying fallback...`);
    }
  }

  throw formatGeminiError(lastError);
}

export async function extractMaterialText(
  mimeType: string,
  buffer: ArrayBuffer
): Promise<string> {
  const supportedTypes = new Set([
    "application/pdf",
    "image/jpeg",
    "image/png",
    "image/webp",
  ]);

  if (!supportedTypes.has(mimeType)) {
    throw new Error("Unsupported file type for Gemini extraction.");
  }

  if (buffer.byteLength === 0 || buffer.byteLength > 4 * 1024 * 1024) {
    throw new Error("PDFs and images must be 4 MB or smaller for automatic extraction.");
  }

  const { ai, model } = getGeminiClient();
  const base64 = Buffer.from(buffer).toString("base64");

  const response = await generateWithFallback(ai, model, {
    contents: [{
      role: "user",
      parts: [
        {
          text: [
            "Extract the readable educational content from this uploaded study material.",
            "Preserve headings, paragraphs, lists, equations, and important labels.",
            "For scanned pages, transcribe the visible text accurately.",
            "Do not invent missing or unreadable content.",
            "Return only the extracted content. If no readable content exists, return an empty response.",
          ].join("\n"),
        },
        {
          inlineData: {
            mimeType,
            data: base64,
          },
        },
      ],
    }],
    config: {
      temperature: 0.1,
    },
  });

  const extracted = response.text?.trim() ?? "";

  if (!extracted) {
    throw new Error("No readable text could be extracted from this file.");
  }

  return extracted;
}
export type ChatHistoryTurn = {
  role: "user" | "assistant";
  content: string;
};

export async function generateStudyChatReply(params: {
  userMessage: string;
  history: ChatHistoryTurn[];
  studentContext: string;
  subjects: SubjectSummary[];
  materialParts: Part[];
}): Promise<ParsedChatResult> {
  const { ai, model } = getGeminiClient();

  const systemInstruction = [
    "You are AfterClass AI, a focused, practical study coach and session planner.",
    "Always ground your advice in the student's real workspace context (subjects, weak areas, deadlines, pending tasks, recent study time, and uploaded materials) when relevant.",
    "Be concise, warm, and actionable.",
    "When the user asks to plan a study session, plan their day, or asks what to study next/now, include concrete, realistic study blocks in `planBlocks` that fit any time budget they mention.",
    "Each plan block's `subjectName` should match one of the student's existing subject names when applicable (or empty string if general).",
    "If the user is asking a conceptual question or general progress check without requesting a schedule/plan, return an empty `planBlocks` array.",
    "If you used information from any attached study file, list those exact filenames in `citedSources`.",
    "Do not fabricate facts from notes that were not provided; if relevant notes are missing, say so clearly.",
    "",
    "--- STUDENT WORKSPACE CONTEXT ---",
    params.studentContext,
  ].join("\n");

  const contents: Content[] = [];

  for (const turn of params.history.slice(-10)) {
    contents.push({
      role: turn.role === "assistant" ? "model" : "user",
      parts: [{ text: turn.content }],
    });
  }

  const currentParts: Part[] = [
    ...params.materialParts,
    { text: params.userMessage },
  ];

  contents.push({
    role: "user",
    parts: currentParts,
  });

  const response = await generateWithFallback(ai, model, {
    contents,
    config: {
      systemInstruction,
      temperature: 0.5,
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          reply: {
            type: Type.STRING,
            description:
              "Concise, helpful response to the student explaining recommendations or answering their question.",
          },
          planBlocks: {
            type: Type.ARRAY,
            description:
              "Optional ordered study blocks when planning a session or recommending tasks.",
            items: {
              type: Type.OBJECT,
              properties: {
                title: {
                  type: Type.STRING,
                  description: "Specific actionable study task title.",
                },
                estimate: {
                  type: Type.INTEGER,
                  description: "Duration in minutes (5 to 240).",
                },
                subjectName: {
                  type: Type.STRING,
                  description: "Matching subject name from the student's subjects, or empty.",
                },
              },
              required: ["title", "estimate", "subjectName"],
            },
          },
          citedSources: {
            type: Type.ARRAY,
            description: "Exact names of uploaded files used to answer, if any.",
            items: { type: Type.STRING },
          },
        },
        required: ["reply", "planBlocks", "citedSources"],
      },
    },
  });

  const rawText = response.text ?? "";
  return parseChatResponseJson(rawText, params.subjects);
}

export async function generateFlashcardSet(params: {
  subjectName: string;
  topicOrInstructions?: string;
  cardCount: number;
  materialParts: Part[];
  materialNames: string[];
}): Promise<ParsedFlashcardsResult> {
  const { ai, model } = getGeminiClient();

  const count = Math.min(20, Math.max(3, Math.round(params.cardCount)));
  const fallbackTitle = params.topicOrInstructions?.trim()
    ? `${params.subjectName}: ${params.topicOrInstructions.trim()}`
    : `${params.subjectName} study deck`;

  const systemInstruction = [
    "You are AfterClass AI generating high-yield active-recall flashcards for a student.",
    "Rules:",
    `- Generate exactly ${count} distinct flashcards.`,
    "- Keep each `front` focused on one clear question, concept, term, or problem prompt.",
    "- Keep each `back` accurate, concise, and easy to verify during self-testing.",
    "- When attached study materials are provided, prioritize concepts, definitions, formulas, and key facts directly from those materials.",
    "- If no materials are attached, generate accurate flashcards for the requested subject and topic.",
    "- Provide a concise deck `title` and a 1-sentence `sourceSummary` describing what the cards cover.",
  ].join("\n");

  const promptParts: Part[] = [
    ...params.materialParts,
    {
      text: [
        `Subject: ${params.subjectName}`,
        params.topicOrInstructions?.trim()
          ? `Focus / topic: ${params.topicOrInstructions.trim()}`
          : "Focus / topic: Key concepts from the subject materials",
        params.materialNames.length > 0
          ? `Available materials: ${params.materialNames.join(", ")}`
          : "No files attached; use subject name and topic.",
        `Requested card count: ${count}`,
      ].join("\n"),
    },
  ];

  const response = await generateWithFallback(ai, model, {
    contents: [{ role: "user", parts: promptParts }],
    config: {
      systemInstruction,
      temperature: 0.4,
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          title: {
            type: Type.STRING,
            description: "Concise flashcard set title.",
          },
          sourceSummary: {
            type: Type.STRING,
            description: "Short summary of the topics/materials covered.",
          },
          cards: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                front: {
                  type: Type.STRING,
                  description: "Question, prompt, or term on the front of the card.",
                },
                back: {
                  type: Type.STRING,
                  description: "Clear answer or explanation on the back of the card.",
                },
              },
              required: ["front", "back"],
            },
          },
        },
        required: ["title", "sourceSummary", "cards"],
      },
    },
  });

  return parseFlashcardsResponseJson(
    response.text ?? "",
    fallbackTitle,
    count
  );
}
