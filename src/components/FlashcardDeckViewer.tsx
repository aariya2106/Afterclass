"use client";

import { useState, useTransition } from "react";
import { Check, ChevronLeft, ChevronRight, Layers, RotateCw, Trash2 } from "lucide-react";
import { deleteFlashcardSet, toggleFlashcardMastered } from "@/app/ai-helper/actions";

export type FlashcardItem = {
  id: string;
  set_id: string;
  subject_id: string;
  front: string;
  back: string;
  position: number;
  mastered: boolean;
};

export type FlashcardSetWithCards = {
  id: string;
  subject_id: string;
  subject_name?: string | null;
  title: string;
  source_summary: string | null;
  created_at: string;
  cards: FlashcardItem[];
};

export default function FlashcardDeckViewer({
  sets: initialSets,
  emptyMessage = "No flashcards generated yet.",
}: {
  sets: FlashcardSetWithCards[];
  emptyMessage?: string;
}) {
  const [sets, setSets] = useState<FlashcardSetWithCards[]>(initialSets);
  const [activeSetId, setActiveSetId] = useState<string>(initialSets[0]?.id ?? "");
  const [cardIndex, setCardIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [viewMode, setViewMode] = useState<"study" | "list">("study");
  const [statusMsg, setStatusMsg] = useState("");
  const [isPending, startTransition] = useTransition();

  // Keep local state in sync when parent passes newly generated sets
  const mergedSets =
    initialSets.length !== sets.length ||
    initialSets[0]?.id !== sets[0]?.id
      ? initialSets
      : sets;

  const activeSet =
    mergedSets.find((s) => s.id === activeSetId) ?? mergedSets[0] ?? null;

  const cards = activeSet?.cards ?? [];
  const safeIndex = cards.length > 0 ? Math.min(cardIndex, cards.length - 1) : 0;
  const currentCard = cards[safeIndex] ?? null;
  const masteredCount = cards.filter((c) => c.mastered).length;

  function selectSet(id: string) {
    setActiveSetId(id);
    setCardIndex(0);
    setFlipped(false);
    setStatusMsg("");
  }

  function handleToggleMastered(card: FlashcardItem) {
    const nextMastered = !card.mastered;
    setStatusMsg("");

    setSets((prev) => {
      const base = prev.length === mergedSets.length ? prev : mergedSets;
      return base.map((set) =>
        set.id !== card.set_id
          ? set
          : {
              ...set,
              cards: set.cards.map((c) =>
                c.id === card.id ? { ...c, mastered: nextMastered } : c
              ),
            }
      );
    });

    startTransition(async () => {
      const res = await toggleFlashcardMastered(card.id, nextMastered);
      if (res.ok === false) {
        setStatusMsg(res.error);
      }
    });
  }

  function handleDeleteSet(set: FlashcardSetWithCards) {
    setStatusMsg("");
    startTransition(async () => {
      const res = await deleteFlashcardSet(set.id, set.subject_id);
      if (res.ok === false) {
        setStatusMsg(res.error);
        return;
      }
      const nextSets = mergedSets.filter((s) => s.id !== set.id);
      setSets(nextSets);
      setActiveSetId(nextSets[0]?.id ?? "");
      setCardIndex(0);
      setFlipped(false);
    });
  }

  if (mergedSets.length === 0) {
    return (
      <div className="mt-4 rounded-xl border border-dashed border-border-subtle px-5 py-8 text-center">
        <p className="text-xs font-bold text-text-primary">{emptyMessage}</p>
        <p className="mt-1 text-[11px] text-text-muted">
          Generate a deck from your subject notes to start active-recall review.
        </p>
      </div>
    );
  }

  return (
    <div className="mt-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-2">
          {mergedSets.map((set) => {
            const active = set.id === activeSet?.id;
            return (
              <button
                key={set.id}
                type="button"
                onClick={() => selectSet(set.id)}
                className={`rounded-lg border px-3 py-2 text-left text-xs transition ${
                  active
                    ? "border-accent-mint bg-bg-olive font-bold text-accent-mint"
                    : "border-border-subtle bg-bg-surface text-text-muted hover:text-text-primary"
                }`}
              >
                <span>{set.title}</span>
                <span className="ml-2 text-[10px] opacity-80">
                  ({set.cards.length})
                </span>
              </button>
            );
          })}
        </div>

        {activeSet && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() =>
                setViewMode((prev) => (prev === "study" ? "list" : "study"))
              }
              className="inline-flex items-center gap-1.5 rounded-lg border border-border-subtle bg-bg-surface px-3 py-1.5 text-[11px] font-semibold text-text-primary transition hover:border-accent-mint"
            >
              <Layers size={13} />
              {viewMode === "study" ? "List all" : "Card view"}
            </button>

            <button
              type="button"
              disabled={isPending}
              onClick={() => handleDeleteSet(activeSet)}
              aria-label={`Delete ${activeSet.title}`}
              className="inline-flex items-center gap-1 rounded-lg border border-red-300/20 bg-red-400/10 px-2.5 py-1.5 text-[11px] font-bold text-red-300 transition hover:bg-red-400/20 disabled:opacity-50"
            >
              <Trash2 size={13} />
              Delete
            </button>
          </div>
        )}
      </div>

      {activeSet && (
        <div className="rounded-xl border border-border-subtle bg-bg-surface p-4 sm:p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              {activeSet.subject_name && (
                <span className="mr-2 rounded bg-bg-olive px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-accent-mint">
                  {activeSet.subject_name}
                </span>
              )}
              <span className="text-xs font-bold text-text-primary">
                {activeSet.title}
              </span>
              {activeSet.source_summary && (
                <p className="mt-1 text-[11px] text-text-muted">
                  {activeSet.source_summary}
                </p>
              )}
            </div>
            <span className="text-[11px] font-semibold text-accent-mint">
              {masteredCount} / {cards.length} mastered
            </span>
          </div>

          {viewMode === "study" && currentCard ? (
            <div>
              <button
                type="button"
                onClick={() => setFlipped((prev) => !prev)}
                className="flex min-h-[180px] w-full flex-col justify-between rounded-xl border border-border-subtle bg-bg-card p-5 text-left transition hover:border-accent-mint/70"
              >
                <div className="flex w-full items-center justify-between text-[10px] font-bold uppercase tracking-widest text-text-muted">
                  <span>
                    {flipped ? "Answer" : "Prompt"} · Card {safeIndex + 1} of{" "}
                    {cards.length}
                  </span>
                  <span className="inline-flex items-center gap-1 text-accent-mint">
                    <RotateCw size={12} />
                    Click to flip
                  </span>
                </div>

                <p className="my-4 whitespace-pre-line text-sm leading-6 text-text-primary sm:text-base">
                  {flipped ? currentCard.back : currentCard.front}
                </p>

                <div className="text-[10px] text-text-muted">
                  {currentCard.mastered ? "✓ Mastered" : "In review"}
                </div>
              </button>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={safeIndex === 0}
                    onClick={() => {
                      setCardIndex((i) => Math.max(0, i - 1));
                      setFlipped(false);
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-border-subtle bg-bg-card px-3 py-2 text-xs font-bold text-text-primary transition hover:border-accent-mint disabled:opacity-40"
                  >
                    <ChevronLeft size={14} />
                    Prev
                  </button>
                  <button
                    type="button"
                    disabled={safeIndex >= cards.length - 1}
                    onClick={() => {
                      setCardIndex((i) => Math.min(cards.length - 1, i + 1));
                      setFlipped(false);
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-border-subtle bg-bg-card px-3 py-2 text-xs font-bold text-text-primary transition hover:border-accent-mint disabled:opacity-40"
                  >
                    Next
                    <ChevronRight size={14} />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => handleToggleMastered(currentCard)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold transition ${
                    currentCard.mastered
                      ? "bg-accent-mint text-text-dark"
                      : "border border-border-subtle bg-bg-card text-text-primary hover:border-accent-mint"
                  }`}
                >
                  <Check size={14} />
                  {currentCard.mastered ? "Mastered" : "Mark mastered"}
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-2">
              {cards.map((card, index) => (
                <div
                  key={card.id}
                  className="flex flex-wrap items-start justify-between gap-3 rounded-lg border border-border-subtle bg-bg-card p-3"
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <p className="text-xs font-bold text-text-primary">
                      {index + 1}. {card.front}
                    </p>
                    <p className="text-xs leading-5 text-text-muted">
                      {card.back}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleToggleMastered(card)}
                    className={`shrink-0 rounded-md px-2.5 py-1 text-[10px] font-bold transition ${
                      card.mastered
                        ? "bg-accent-mint text-text-dark"
                        : "border border-border-subtle text-text-muted hover:text-text-primary"
                    }`}
                  >
                    {card.mastered ? "✓ Mastered" : "Mark mastered"}
                  </button>
                </div>
              ))}
            </div>
          )}

          {statusMsg && (
            <p className="mt-2 text-[11px] text-status-red-text">{statusMsg}</p>
          )}
        </div>
      )}
    </div>
  );
}
