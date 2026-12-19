import Link from "next/link";

type AskAIButtonProps = {
  subjectId?: string;
};

export default function AskAIButton({ subjectId }: AskAIButtonProps) {
  const href = subjectId
    ? `/ai-helper?subject=${encodeURIComponent(subjectId)}`
    : "/ai-helper";

  return (
    <Link
      href={href}
      className="inline-flex shrink-0 items-center justify-center rounded-lg border border-accent-lime/50 bg-bg-olive px-4 py-2 text-xs font-bold text-accent-mint transition hover:border-accent-lime hover:bg-accent-mint hover:text-text-dark"
    >
      ✧ Ask AI
    </Link>
  );
}