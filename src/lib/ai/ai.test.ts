import { describe, expect, it } from "vitest";
import JSZip from "jszip";
import {
  matchSubjectId,
  parseChatResponseJson,
  parseFlashcardsResponseJson,
  sanitizeFlashcards,
  sanitizePlanBlocks,
  stripCodeFences,
} from "./schemas";
import { extractOfficeXmlText, stripXmlTags, truncateText } from "./materials";
import { formatDeadlineAlert } from "./context";

const SUBJECTS = [
  { id: "sub-bio", name: "Biology", strength: "weak", goal_percentage: 85 },
  { id: "sub-calc", name: "Calculus II", strength: "mediocre", goal_percentage: 90 },
];

describe("AI schema parsing and sanitization", () => {
  it("strips markdown code fences cleanly", () => {
    expect(stripCodeFences('```json\n{"reply":"ok"}\n```')).toBe('{"reply":"ok"}');
    expect(stripCodeFences('  {"reply":"plain"}  ')).toBe('{"reply":"plain"}');
  });

  it("matches subject names case-insensitively and partially", () => {
    expect(matchSubjectId("biology", SUBJECTS)).toEqual({
      id: "sub-bio",
      name: "Biology",
    });
    expect(matchSubjectId("Calculus", SUBJECTS)).toEqual({
      id: "sub-calc",
      name: "Calculus II",
    });
    expect(matchSubjectId("History", SUBJECTS)).toEqual({
      id: null,
      name: "History",
    });
  });

  it("sanitizes and clamps study plan blocks", () => {
    const blocks = sanitizePlanBlocks(
      [
        { title: "  Revise cell respiration  ", estimate: 25, subjectName: "biology" },
        { title: "Quick recap", estimate: 1, subjectName: "" },
        { title: "Deep work", estimate: 999, subjectName: "Calculus" },
        { title: "   ", estimate: 20, subjectName: "Biology" },
      ],
      SUBJECTS
    );

    expect(blocks).toEqual([
      {
        title: "Revise cell respiration",
        estimate: 25,
        subject_id: "sub-bio",
        subject_name: "Biology",
      },
      {
        title: "Quick recap",
        estimate: 5,
        subject_id: null,
        subject_name: null,
      },
      {
        title: "Deep work",
        estimate: 240,
        subject_id: "sub-calc",
        subject_name: "Calculus II",
      },
    ]);
  });

  it("parses structured chat JSON and falls back cleanly on plain text", () => {
    const structured = parseChatResponseJson(
      JSON.stringify({
        reply: "Focus on Biology first.",
        planBlocks: [
          { title: "Practice ATP cycle", estimate: 20, subjectName: "Biology" },
        ],
        citedSources: ["cell-notes.pdf", ""],
      }),
      SUBJECTS
    );

    expect(structured.reply).toBe("Focus on Biology first.");
    expect(structured.planBlocks).toHaveLength(1);
    expect(structured.planBlocks[0].subject_id).toBe("sub-bio");
    expect(structured.citedSources).toEqual(["cell-notes.pdf"]);

    const plain = parseChatResponseJson("Just review your flashcards.", SUBJECTS);
    expect(plain).toEqual({
      reply: "Just review your flashcards.",
      planBlocks: [],
      citedSources: [],
    });
  });

  it("deduplicates and limits generated flashcards", () => {
    const cards = sanitizeFlashcards(
      [
        { front: "What is ATP?", back: "Primary cellular energy carrier." },
        { front: "what is atp?", back: "Duplicate question." },
        { front: "", back: "Missing front" },
        { front: "Mitochondria?", back: "Site of oxidative phosphorylation." },
      ],
      5
    );

    expect(cards).toEqual([
      { front: "What is ATP?", back: "Primary cellular energy carrier." },
      { front: "Mitochondria?", back: "Site of oxidative phosphorylation." },
    ]);
  });

  it("parses flashcard JSON and throws if no valid cards exist", () => {
    const parsed = parseFlashcardsResponseJson(
      '```json\n{"title":"Cell Respiration","sourceSummary":"From notes","cards":[{"front":"Q1","back":"A1"}]}\n```',
      "Fallback",
      10
    );
    expect(parsed.title).toBe("Cell Respiration");
    expect(parsed.cards).toHaveLength(1);

    expect(() =>
      parseFlashcardsResponseJson('{"title":"Empty","cards":[]}', "Fallback", 10)
    ).toThrow(/valid flashcards/i);
  });
});

describe("material extraction helpers", () => {
  it("strips XML tags and decodes entities", () => {
    expect(stripXmlTags("<w:p><w:r><w:t>ATP &amp; ADP</w:t></w:r></w:p><w:p><w:t>2 &lt; 3</w:t></w:p>")).toBe(
      "ATP & ADP\n2 < 3"
    );
  });

  it("extracts text from DOCX and PPTX zip archives", async () => {
    const docxZip = new JSZip();
    docxZip.file(
      "word/document.xml",
      "<w:document><w:body><w:p><w:t>Glycolysis splits glucose.</w:t></w:p></w:body></w:document>"
    );
    const docxBuf = await docxZip.generateAsync({ type: "uint8array" });

    const docxText = await extractOfficeXmlText(
      docxBuf,
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
    );
    expect(docxText).toBe("Glycolysis splits glucose.");

    const pptxZip = new JSZip();
    pptxZip.file("ppt/slides/slide2.xml", "<p:sld><a:p><a:t>Krebs cycle</a:t></a:p></p:sld>");
    pptxZip.file("ppt/slides/slide1.xml", "<p:sld><a:p><a:t>Intro</a:t></a:p></p:sld>");
    const pptxBuf = await pptxZip.generateAsync({ type: "uint8array" });

    const pptxText = await extractOfficeXmlText(
      pptxBuf,
      "application/vnd.openxmlformats-officedocument.presentationml.presentation"
    );
    expect(pptxText).toBe("Slide 1: Intro\n\nSlide 2: Krebs cycle");
  });

  it("truncates overly long text cleanly", () => {
    expect(truncateText("abcdef", 4)).toBe("abcd\n...[truncated]");
    expect(truncateText("abc", 4)).toBe("abc");
  });

  it("formats deadline urgency labels relative to student date", () => {
    expect(formatDeadlineAlert("2026-12-16T12:00:00Z", "2026-12-18", "UTC")).toEqual({
      label: "2 days overdue",
      urgent: true,
    });
    expect(formatDeadlineAlert("2026-12-18T20:00:00Z", "2026-12-18", "UTC")).toEqual({
      label: "due today",
      urgent: true,
    });
    expect(formatDeadlineAlert("2026-12-21T12:00:00Z", "2026-12-18", "UTC")).toEqual({
      label: "in 3 days",
      urgent: true,
    });
    expect(formatDeadlineAlert("2026-12-30T12:00:00Z", "2026-12-18", "UTC")).toEqual({
      label: "in 12 days",
      urgent: false,
    });
  });
});
