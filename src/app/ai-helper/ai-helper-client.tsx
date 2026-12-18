"use client";

import {
  BookOpen,
  CalendarDays,
  ChartNoAxesColumnIncreasing,
  Check,
  LayoutDashboard,
  Library,
  Loader2,
  Settings,
  Sparkles,
  Trophy,
} from "lucide-react";
import Link from "next/link";
import { useMemo, useState, type FormEvent } from "react";
import FlashcardDeckViewer, {
  type FlashcardSetWithCards,
} from "@/components/FlashcardDeckViewer";
import {
  DAILY_CHAT_LIMIT,
  DAILY_FLASHCARD_SET_LIMIT,
  type PlanBlock,
  type SourceRef,
  type SubjectSummary,
} from "@/lib/ai/schemas";
import type { DeadlineAlert, UsageCounts } from "@/lib/ai/context";
import { addPlanBlocksToTasks } from "./actions";

export type ChatMessageItem = {
  id: string;
  role: "user" | "assistant";
  content: string;
  subject_id?: string | null;
  plan_blocks?: PlanBlock[] | null;
  sources?: SourceRef[] | null;
  created_at?: string;
};

export type SubjectFileItem = {
  id: string;
  subject_id: string;
  original_name: string;
  mime_type: string;
};

const navItems = [
  { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
  { label: "Study", href: "/study", icon: BookOpen },
  { label: "Calendar", href: "/calendar", icon: CalendarDays },
  { label: "Subjects", href: "/subjects", icon: Library },
  { label: "Progress", href: "/progress", icon: ChartNoAxesColumnIncreasing },
  { label: "Leaderboard", href: "/leaderboard", icon: Trophy },
  { label: "AI helper", href: "/ai-helper", icon: Sparkles },
  { label: "Settings", href: "/settings", icon: Settings },
];

const quickPrompts = [
  "Plan my day",
  "I have 45 minutes. What should I study now?",
  "Explain a key concept from my notes",
  "How am I doing with my deadlines?",
];

export default function AIHelperClient({
  studentName,
  subjects,
  files,
  deadlineAlerts,
  initialMessages,
  initialFlashcardSets,
  initialUsage,
  initialSubjectId,
  initialTab,
  geminiConfigured,
  migrationNeeded,
}: {
  studentName: string;
  subjects: SubjectSummary[];
  files: SubjectFileItem[];
  deadlineAlerts: DeadlineAlert[];
  initialMessages: ChatMessageItem[];
  initialFlashcardSets: FlashcardSetWithCards[];
  initialUsage: UsageCounts;
  initialSubjectId: string;
  initialTab: "chat" | "flashcards";
  geminiConfigured: boolean;
  migrationNeeded: boolean;
}) {
  const [activeTab, setActiveTab] = useState<"chat" | "flashcards">(initialTab);
  const [messages, setMessages] = useState<ChatMessageItem[]>(initialMessages);
  const [flashcardSets, setFlashcardSets] =
    useState<FlashcardSetWithCards[]>(initialFlashcardSets);
  const [usage, setUsage] = useState<UsageCounts>(initialUsage);

  // Chat state
  const [chatSubjectId, setChatSubjectId] = useState<string>(initialSubjectId);
  const [input, setInput] = useState("");
  const [chatLoading, setChatLoading] = useState(false);
  const [chatError, setChatError] = useState("");
  const [historyCleared, setHistoryCleared] = useState(false);
  const [addedBlocksForMsg, setAddedBlocksForMsg] = useState<Record<string, number>>({});
  const [addingMsgId, setAddingMsgId] = useState<string | null>(null);
  const [taskFeedback, setTaskFeedback] = useState("");

  // Flashcard generator state
  const [deckSubjectId, setDeckSubjectId] = useState<string>(
    initialSubjectId || subjects[0]?.id || ""
  );
  const [deckTopic, setDeckTopic] = useState("");
  const [cardCount, setCardCount] = useState(8);
  const [selectedFileIds, setSelectedFileIds] = useState<string[]>([]);
  const [deckLoading, setDeckLoading] = useState(false);
  const [deckError, setDeckError] = useState("");
  const [deckSuccess, setDeckSuccess] = useState("");

  const subjectFilesForDeck = useMemo(
    () => files.filter((f) => f.subject_id === deckSubjectId),
    [files, deckSubjectId]
  );

  const subjectFilesForChat = useMemo(
    () =>
      chatSubjectId
        ? files.filter((f) => f.subject_id === chatSubjectId)
        : [],
    [files, chatSubjectId]
  );

  function handleDeckSubjectChange(nextId: string) {
    setDeckSubjectId(nextId);
    setSelectedFileIds([]);
    setDeckError("");
    setDeckSuccess("");
  }

  function toggleFileSelection(fileId: string) {
    setSelectedFileIds((prev) =>
      prev.includes(fileId)
        ? prev.filter((id) => id !== fileId)
        : [...prev, fileId]
    );
  }

  async function sendMessage(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || chatLoading) return;

    setChatError("");
    setTaskFeedback("");
    setHistoryCleared(false);
    setChatLoading(true);

    const optimisticId = `temp-${Date.now()}`;
    setMessages((prev) => [
      ...prev,
      { id: optimisticId, role: "user", content: trimmed, subject_id: chatSubjectId || null },
    ]);
    setInput("");

    try {
      const res = await fetch("/api/ai/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: trimmed,
          subjectId: chatSubjectId || null,
        }),
      });

      const data = (await res.json()) as {
        userMessage?: ChatMessageItem;
        assistantMessage?: ChatMessageItem;
        usage?: UsageCounts;
        error?: string;
      };

      if (!res.ok || !data.userMessage || !data.assistantMessage) {
        setMessages((prev) => prev.filter((m) => m.id !== optimisticId));
        setInput(trimmed);
        setChatError(data.error ?? "Could not get a reply from AfterClass AI.");
        return;
      }

      setMessages((prev) => [
        ...prev.filter((m) => m.id !== optimisticId),
        data.userMessage!,
        data.assistantMessage!,
      ]);

      if (data.usage) setUsage(data.usage);
    } catch {
      setMessages((prev) => prev.filter((m) => m.id !== optimisticId));
      setInput(trimmed);
      setChatError("Network error while contacting AfterClass AI.");
    } finally {
      setChatLoading(false);
    }
  }

  async function clearHistory() {
    setChatError("");
    setTaskFeedback("");

    try {
      const res = await fetch("/api/ai/chat", { method: "DELETE" });
      if (!res.ok) {
        setChatError("Could not delete chat history.");
        return;
      }
      setMessages([]);
      setHistoryCleared(true);
    } catch {
      setChatError("Could not delete chat history.");
    }
  }

  async function handleAddPlanBlocks(messageId: string, blocks: PlanBlock[]) {
    setAddingMsgId(messageId);
    setTaskFeedback("");
    setChatError("");

    const result = await addPlanBlocksToTasks(blocks);
    setAddingMsgId(null);

    if (result.ok === false) {
      setChatError(result.error);
      return;
    }

    setAddedBlocksForMsg((prev) => ({ ...prev, [messageId]: result.count }));
    setTaskFeedback(
      `Added ${result.count} ${result.count === 1 ? "task" : "tasks"} to your Study workspace.`
    );
  }

  async function handleGenerateFlashcards(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!deckSubjectId || deckLoading) return;

    setDeckError("");
    setDeckSuccess("");
    setDeckLoading(true);

    try {
      const res = await fetch("/api/ai/flashcards", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          subjectId: deckSubjectId,
          topic: deckTopic.trim(),
          cardCount,
          fileIds: selectedFileIds.length > 0 ? selectedFileIds : undefined,
        }),
      });

      const data = (await res.json()) as {
        set?: {
          id: string;
          subject_id: string;
          title: string;
          source_summary: string | null;
          created_at: string;
        };
        cards?: FlashcardSetWithCards["cards"];
        usage?: UsageCounts;
        error?: string;
      };

      if (!res.ok || !data.set || !data.cards) {
        setDeckError(data.error ?? "Could not generate flashcards.");
        return;
      }

      const subjectName =
        subjects.find((s) => s.id === data.set!.subject_id)?.name ?? null;

      const newSet: FlashcardSetWithCards = {
        ...data.set,
        subject_name: subjectName,
        cards: data.cards,
      };

      setFlashcardSets((prev) => [newSet, ...prev]);
      setDeckTopic("");
      setDeckSuccess(
        `Generated "${newSet.title}" with ${newSet.cards.length} flashcards.`
      );
      if (data.usage) setUsage(data.usage);
    } catch {
      setDeckError("Network error while generating flashcards.");
    } finally {
      setDeckLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen bg-bg-canvas text-text-primary">
      <aside className="hidden w-64 shrink-0 flex-col border-r border-border-subtle bg-bg-surface lg:flex">
        <Link
          href="/dashboard"
          className="flex h-20 items-center gap-2 border-b border-border-subtle px-7 text-2xl font-black tracking-tight"
        >
          <span className="text-accent-mint">✳</span>
          afterclass.
        </Link>

        <div className="px-5 pt-8">
          <p className="mb-4 px-3 text-[10px] font-bold uppercase tracking-[0.2em] text-text-muted">
            Workspace
          </p>

          <nav className="space-y-1">
            {navItems.map((item) => {
              const active = item.href === "/ai-helper";

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center gap-3 rounded-xl border px-3 py-3 text-sm transition-colors ${
                    active
                      ? "border-border-subtle bg-bg-olive font-bold text-accent-mint"
                      : "border-transparent text-text-muted hover:bg-bg-olive hover:text-text-primary"
                  }`}
                >
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center">
                    <item.icon size={18} strokeWidth={1.7} />
                  </span>
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="mt-auto border-t border-border-subtle p-6">
          <p className="mb-2 text-[10px] font-bold uppercase tracking-[0.18em] text-text-muted">
            Personal workspace
          </p>
          <p className="truncate text-sm font-bold">{studentName}</p>
          <p className="mt-1 text-xs text-text-muted">Gemini study backend</p>
        </div>
      </aside>

      <div className="min-w-0 flex-1">
        <header className="flex min-h-16 items-center justify-between gap-4 border-b border-border-subtle bg-bg-surface/80 px-5 sm:px-8">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-text-muted">
              Study assistant
            </p>
            <p className="mt-1 text-xs font-semibold text-accent-mint lg:hidden">
              afterclass.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <span className="hidden text-[10px] font-bold uppercase tracking-widest text-text-muted sm:block">
              Powered by Gemini
            </span>
            <span className="rounded-lg border border-border-subtle bg-bg-olive px-3 py-2 text-[10px] font-bold text-accent-mint">
              ✧ Ask AI
            </span>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1320px] p-5 sm:p-8">
          <section className="mb-6 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="mb-1 text-[10px] font-bold uppercase tracking-[0.2em] text-accent-mint">
                Your study assistant
              </p>
              <h1 className="text-4xl font-black tracking-tight sm:text-5xl">
                AI helper
              </h1>
              <p className="mt-2 text-sm text-text-muted">
                Plan a study session from your deadlines or generate flashcards from your uploaded notes.
              </p>
            </div>

            <div className="inline-flex rounded-xl border border-border-subtle bg-bg-surface p-1">
              <button
                type="button"
                onClick={() => setActiveTab("chat")}
                className={`rounded-lg px-4 py-2 text-xs font-bold transition ${
                  activeTab === "chat"
                    ? "bg-accent-mint text-text-dark"
                    : "text-text-muted hover:text-text-primary"
                }`}
              >
                Study planner chat
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("flashcards")}
                className={`rounded-lg px-4 py-2 text-xs font-bold transition ${
                  activeTab === "flashcards"
                    ? "bg-accent-mint text-text-dark"
                    : "text-text-muted hover:text-text-primary"
                }`}
              >
                Flashcard generator
              </button>
            </div>
          </section>

          {(!geminiConfigured || migrationNeeded) && (
            <div className="mb-5 space-y-2">
              {!geminiConfigured && (
                <div className="rounded-xl border border-accent-lime/30 bg-bg-card p-4 text-xs leading-5 text-accent-lime">
                  <strong>Setup required:</strong> Add{" "}
                  <code className="rounded bg-bg-surface px-1.5 py-0.5 text-text-primary">
                    GEMINI_API_KEY
                  </code>{" "}
                  to <code className="rounded bg-bg-surface px-1.5 py-0.5 text-text-primary">.env.local</code>{" "}
                  and restart the server to enable AI responses and flashcard generation.
                </div>
              )}
              {migrationNeeded && (
                <div className="rounded-xl border border-red-300/20 bg-red-400/10 p-4 text-xs leading-5 text-red-200">
                  <strong>Database migration needed:</strong> Push the{" "}
                  <code>20261218170000_ai_chat_and_flashcards.sql</code> migration to Supabase to persist chat history and flashcard sets.
                </div>
              )}
            </div>
          )}

          <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_290px]">
            {activeTab === "chat" ? (
              <section className="min-w-0 overflow-hidden rounded-2xl border border-border-subtle bg-bg-card p-4 shadow-lg sm:p-5">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                  <h2 className="text-base font-bold">Study session planner</h2>

                  <div className="flex items-center gap-2">
                    <label htmlFor="chat-subject" className="sr-only">
                      Subject context
                    </label>
                    <select
                      id="chat-subject"
                      value={chatSubjectId}
                      onChange={(e) => setChatSubjectId(e.target.value)}
                      className="rounded-lg border border-border-subtle bg-bg-surface px-3 py-1.5 text-[11px] font-semibold text-text-primary outline-none focus:border-accent-mint"
                    >
                      <option value="">All subjects & materials</option>
                      {subjects.map((s) => (
                        <option key={s.id} value={s.id}>
                          Focus: {s.name}
                        </option>
                      ))}
                    </select>
                    <span className="rounded-md bg-bg-olive px-3 py-1.5 text-[9px] font-bold uppercase tracking-wider text-accent-mint">
                      Study session
                    </span>
                  </div>
                </div>

                {subjectFilesForChat.length > 0 && (
                  <p className="mb-3 text-[11px] text-text-muted">
                    Reading up to 4 recent files from this subject:{" "}
                    {subjectFilesForChat
                      .slice(0, 4)
                      .map((f) => f.original_name)
                      .join(", ")}
                  </p>
                )}

                <div
                  className={`mb-4 rounded-xl border p-4 ${
                    deadlineAlerts.length > 0
                      ? "border-red-300/15 bg-red-400/10"
                      : "border-border-subtle bg-bg-surface"
                  }`}
                >
                  <p
                    className={`text-[9px] font-bold uppercase tracking-widest ${
                      deadlineAlerts.length > 0 ? "text-red-300" : "text-accent-mint"
                    }`}
                  >
                    Deadline check
                  </p>
                  {deadlineAlerts.length > 0 ? (
                    <p className="mt-1 text-xs leading-5 text-text-primary">
                      {deadlineAlerts
                        .map(
                          (d) =>
                            `${d.title}${d.subjectName ? ` (${d.subjectName})` : ""} — ${d.dueLabel}`
                        )
                        .join(" · ")}
                    </p>
                  ) : (
                    <p className="mt-1 text-xs leading-5 text-text-muted">
                      No overdue or urgent deadlines in the next 5 days.
                    </p>
                  )}
                </div>

                <div className="space-y-3">
                  {messages.map((message, index) => {
                    const blocks = message.plan_blocks ?? [];
                    const sources = message.sources ?? [];
                    const addedCount = addedBlocksForMsg[message.id];

                    return (
                      <div
                        key={message.id || `${index}-${message.role}`}
                        className={`rounded-xl p-4 ${
                          message.role === "user"
                            ? "ml-0 bg-bg-olive sm:ml-8"
                            : "mr-0 border border-border-subtle bg-bg-surface"
                        }`}
                      >
                        <p className="mb-1 text-[9px] font-bold uppercase tracking-widest text-text-muted">
                          {message.role === "user" ? "You" : "✳ AfterClass AI"}
                        </p>

                        <p className="whitespace-pre-line text-xs leading-6 text-text-primary">
                          {message.content}
                        </p>

                        {message.role === "assistant" && blocks.length > 0 && (
                          <div className="mt-3 space-y-1.5 rounded-lg border border-border-subtle bg-bg-card p-3 text-[11px] text-text-primary">
                            {blocks.map((block, blockIdx) => (
                              <div
                                key={`${message.id}-b-${blockIdx}`}
                                className="flex flex-wrap items-center justify-between gap-2"
                              >
                                <p>
                                  <span className="font-bold text-accent-mint">
                                    {String(blockIdx + 1).padStart(2, "0")}
                                  </span>{" "}
                                  &nbsp; {block.estimate} min · {block.title}
                                </p>
                                {block.subject_name && (
                                  <span className="rounded bg-bg-olive px-2 py-0.5 text-[10px] text-text-muted">
                                    {block.subject_name}
                                  </span>
                                )}
                              </div>
                            ))}

                            <div className="flex flex-wrap items-center gap-3 pt-2">
                              <button
                                type="button"
                                disabled={
                                  addingMsgId === message.id || addedCount !== undefined
                                }
                                onClick={() =>
                                  handleAddPlanBlocks(message.id, blocks)
                                }
                                className="inline-flex items-center gap-1.5 rounded-md bg-accent-mint px-3 py-2 text-[10px] font-bold text-text-dark transition hover:brightness-105 disabled:opacity-60"
                              >
                                {addingMsgId === message.id ? (
                                  <>
                                    <Loader2 size={12} className="animate-spin" />
                                    Adding...
                                  </>
                                ) : addedCount !== undefined ? (
                                  <>
                                    <Check size={12} />
                                    Added {addedCount} to Study
                                  </>
                                ) : (
                                  "Add to-do"
                                )}
                              </button>

                              {addedCount !== undefined && (
                                <Link
                                  href="/study"
                                  className="text-[11px] font-bold text-accent-mint hover:underline"
                                >
                                  Open Study tasks →
                                </Link>
                              )}
                            </div>
                          </div>
                        )}

                        {message.role === "assistant" && sources.length > 0 && (
                          <p className="mt-2.5 text-[10px] text-text-muted">
                            Sources:{" "}
                            {sources
                              .map((s) =>
                                s.folder ? `${s.name} (${s.folder})` : s.name
                              )
                              .join(", ")}
                          </p>
                        )}
                      </div>
                    );
                  })}

                  {chatLoading && (
                    <div className="rounded-xl border border-border-subtle bg-bg-surface p-4">
                      <p className="mb-1 text-[9px] font-bold uppercase tracking-widest text-text-muted">
                        ✳ AfterClass AI
                      </p>
                      <p className="inline-flex items-center gap-2 text-xs text-text-muted">
                        <Loader2 size={14} className="animate-spin text-accent-mint" />
                        Planning with your subjects, deadlines, and notes...
                      </p>
                    </div>
                  )}

                  {messages.length === 0 && !chatLoading && (
                    <div className="rounded-xl border border-dashed border-border-subtle px-4 py-12 text-center">
                      <p className="text-sm font-bold">Start a new conversation</p>
                      <p className="mt-2 text-xs text-text-muted">
                        Ask how much time you have today, or choose a quick prompt on the right.
                      </p>
                    </div>
                  )}
                </div>

                {chatError && (
                  <p role="alert" className="mt-3 text-xs text-status-red-text">
                    {chatError}
                  </p>
                )}

                {taskFeedback && (
                  <p role="status" className="mt-3 text-xs text-accent-mint">
                    {taskFeedback}
                  </p>
                )}

                <form onSubmit={sendMessage} className="mt-4 flex gap-2">
                  <input
                    value={input}
                    onChange={(event) => setInput(event.target.value)}
                    placeholder="Ask a study question or say how much time you have..."
                    aria-label="Ask a study question"
                    disabled={chatLoading}
                    className="min-w-0 flex-1 rounded-lg border border-border-subtle bg-bg-surface px-4 py-3 text-xs text-text-primary outline-none transition placeholder:text-text-muted focus:border-accent-mint disabled:opacity-60"
                  />
                  <button
                    type="submit"
                    disabled={!input.trim() || chatLoading}
                    className="rounded-lg bg-accent-mint px-4 py-3 text-xs font-bold text-text-dark transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    {chatLoading ? "Sending..." : "Send ↑"}
                  </button>
                </form>

                <p className="mt-3 text-[10px] leading-5 text-text-muted">
                  AI can make mistakes. General-knowledge answers are not a substitute for checking your study materials.
                </p>
              </section>
            ) : (
              <section className="min-w-0 space-y-6 rounded-2xl border border-border-subtle bg-bg-card p-4 shadow-lg sm:p-5">
                <div>
                  <div className="mb-4 flex items-center justify-between gap-3">
                    <div>
                      <h2 className="text-base font-bold">Generate flashcards</h2>
                      <p className="mt-1 text-xs text-text-muted">
                        Create active-recall flashcards from your subject&apos;s uploaded PDFs, slides, DOCX, or TXT notes.
                      </p>
                    </div>
                    <span className="rounded-md bg-bg-olive px-3 py-1.5 text-[9px] font-bold uppercase tracking-wider text-accent-mint">
                      Active recall
                    </span>
                  </div>

                  {subjects.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-border-subtle p-6 text-center">
                      <p className="text-sm font-bold">Add a subject first</p>
                      <p className="mt-1 text-xs text-text-muted">
                        Create a subject and optionally upload notes so flashcards can be saved to it.
                      </p>
                      <Link
                        href="/subjects"
                        className="mt-3 inline-flex rounded-lg bg-accent-mint px-4 py-2 text-xs font-bold text-text-dark"
                      >
                        Go to Subjects →
                      </Link>
                    </div>
                  ) : (
                    <form onSubmit={handleGenerateFlashcards} className="space-y-4">
                      <div className="grid gap-3 sm:grid-cols-2">
                        <div>
                          <label
                            htmlFor="deck-subject"
                            className="mb-1.5 block text-[10px] font-bold uppercase tracking-wider text-text-muted"
                          >
                            Subject
                          </label>
                          <select
                            id="deck-subject"
                            value={deckSubjectId}
                            onChange={(e) => handleDeckSubjectChange(e.target.value)}
                            className="w-full rounded-lg border border-border-subtle bg-bg-surface px-3 py-2.5 text-xs text-text-primary outline-none focus:border-accent-mint"
                          >
                            {subjects.map((subject) => (
                              <option key={subject.id} value={subject.id}>
                                {subject.name}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label
                            htmlFor="deck-count"
                            className="mb-1.5 block text-[10px] font-bold uppercase tracking-wider text-text-muted"
                          >
                            Number of cards
                          </label>
                          <select
                            id="deck-count"
                            value={cardCount}
                            onChange={(e) => setCardCount(Number(e.target.value))}
                            className="w-full rounded-lg border border-border-subtle bg-bg-surface px-3 py-2.5 text-xs text-text-primary outline-none focus:border-accent-mint"
                          >
                            <option value={5}>5 cards (quick review)</option>
                            <option value={8}>8 cards (standard)</option>
                            <option value={12}>12 cards (deep review)</option>
                            <option value={15}>15 cards (exam prep)</option>
                          </select>
                        </div>
                      </div>

                      <div>
                        <label
                          htmlFor="deck-topic"
                          className="mb-1.5 block text-[10px] font-bold uppercase tracking-wider text-text-muted"
                        >
                          Topic or focus instructions (optional)
                        </label>
                        <input
                          id="deck-topic"
                          value={deckTopic}
                          onChange={(e) => setDeckTopic(e.target.value)}
                          placeholder="e.g. Glycolysis & Krebs cycle key enzymes, or leave blank to cover your uploaded notes"
                          className="w-full rounded-lg border border-border-subtle bg-bg-surface px-4 py-2.5 text-xs text-text-primary outline-none placeholder:text-text-muted focus:border-accent-mint"
                        />
                      </div>

                      {subjectFilesForDeck.length > 0 && (
                        <div>
                          <p className="mb-2 text-[10px] font-bold uppercase tracking-wider text-text-muted">
                            Source files (leave unchecked to auto-include latest files)
                          </p>
                          <div className="flex flex-wrap gap-2">
                            {subjectFilesForDeck.map((file) => {
                              const checked = selectedFileIds.includes(file.id);
                              return (
                                <button
                                  key={file.id}
                                  type="button"
                                  onClick={() => toggleFileSelection(file.id)}
                                  className={`rounded-lg border px-3 py-1.5 text-[11px] transition ${
                                    checked
                                      ? "border-accent-mint bg-bg-olive font-bold text-accent-mint"
                                      : "border-border-subtle bg-bg-surface text-text-muted hover:text-text-primary"
                                  }`}
                                >
                                  {checked ? "✓ " : ""}
                                  {file.original_name}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      <div className="flex flex-wrap items-center gap-3">
                        <button
                          type="submit"
                          disabled={deckLoading || !deckSubjectId}
                          className="inline-flex items-center gap-2 rounded-lg bg-accent-mint px-5 py-2.5 text-xs font-bold text-text-dark transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          {deckLoading ? (
                            <>
                              <Loader2 size={14} className="animate-spin" />
                              Generating flashcards...
                            </>
                          ) : (
                            "✧ Generate flashcards"
                          )}
                        </button>

                        {deckError && (
                          <p role="alert" className="text-xs text-status-red-text">
                            {deckError}
                          </p>
                        )}
                        {deckSuccess && (
                          <p role="status" className="text-xs text-accent-mint">
                            {deckSuccess}
                          </p>
                        )}
                      </div>
                    </form>
                  )}
                </div>

                <div className="border-t border-border-subtle pt-5">
                  <h3 className="text-sm font-bold">Your flashcard decks</h3>
                  <FlashcardDeckViewer
                    sets={flashcardSets}
                    emptyMessage="No flashcard decks yet."
                  />
                </div>
              </section>
            )}

            <aside className="space-y-5">
              <section className="rounded-2xl border border-border-subtle bg-bg-card p-4 shadow-lg">
                <h2 className="mb-4 text-base font-bold">Quick prompts</h2>

                <div className="flex flex-wrap gap-2 xl:flex-col xl:items-start">
                  {quickPrompts.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => {
                        setActiveTab("chat");
                        setInput(prompt);
                      }}
                      className="rounded-md border border-border-subtle bg-bg-olive px-3 py-2 text-left text-[10px] font-semibold text-text-primary transition hover:border-accent-mint hover:text-accent-mint"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>

                <div className="my-4 border-t border-border-subtle" />

                <h3 className="text-[9px] font-bold uppercase tracking-widest text-text-muted">
                  Today&apos;s usage
                </h3>
                <p className="mt-2 text-xs leading-5 text-text-primary">
                  {usage.chatMessagesToday} of {DAILY_CHAT_LIMIT} chat messages
                </p>
                <p className="text-xs leading-5 text-text-primary">
                  {usage.flashcardSetsToday} of {DAILY_FLASHCARD_SET_LIMIT} flashcard sets
                </p>

                <button
                  type="button"
                  onClick={clearHistory}
                  className="mt-4 rounded-md border border-red-300/20 bg-red-400/10 px-3 py-2 text-[10px] font-bold text-red-300 transition hover:bg-red-400/20"
                >
                  Delete chat history
                </button>

                {historyCleared && (
                  <p className="mt-2 text-[10px] text-accent-mint">
                    Conversation cleared.
                  </p>
                )}
              </section>

              <section className="rounded-2xl border border-border-subtle bg-bg-card p-4">
                <h2 className="text-sm font-bold">Need another approach?</h2>
                <p className="mt-2 text-[11px] leading-5 text-text-muted">
                  Organize your tasks and run a focused Pomodoro timer in your Study workspace.
                </p>
                <Link
                  href="/study"
                  className="mt-3 inline-flex rounded-lg border border-border-subtle px-3 py-2 text-[10px] font-bold text-accent-mint transition hover:bg-bg-olive"
                >
                  Open study tasks →
                </Link>
              </section>
            </aside>
          </div>
        </main>
      </div>
    </div>
  );
}
