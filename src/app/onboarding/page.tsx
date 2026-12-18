"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { AuthSplitShell } from "@/components/AuthSplitShell";
import { createClient } from "@/lib/supabase/client";

type EducationLevel = "High school" | "University";
type StrengthLevel = "Weak" | "Mediocre" | "Strong";

interface SubjectDraft {
  name: string;
  color: string;
  strength: StrengthLevel;
  goalPercentage: string;
}

const SUBJECT_SWATCHES = ["#A9D9C5", "#B9A2E8", "#83CFE0", "#E9A783"];

export default function OnboardingPage() {
  const router = useRouter();
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);

  // Step 1: Profile
  const [educationLevel, setEducationLevel] =
    useState<EducationLevel>("High school");
  const [birthDate, setBirthDate] = useState("");
  const [dailyGoal, setDailyGoal] = useState("30 minutes per day");

  // Step 2: Subjects
  const [subjects, setSubjects] = useState<SubjectDraft[]>([
    {
      name: "Biology",
      color: "#A9D9C5",
      strength: "Weak",
      goalPercentage: "80",
    },
  ]);

  // Step 3: Notes (optional)
  const [skipNotes, setSkipNotes] = useState(true);

  // Step 4: Deadlines (optional)
  const [deadlineTitle, setDeadlineTitle] = useState("");
  const [deadlineDate, setDeadlineDate] = useState("");

  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const posterContent =
    step === 1
      ? {
          tag: "AFTERCLASS / SETUP",
          headline: "Build your\nstudy space.",
          subcopy: "Start with the basics. You can adjust your setup later.",
        }
      : {
          tag: "AFTERCLASS / SETUP",
          headline: "Know where\nto focus.",
          subcopy:
            "Add subjects, rate your confidence, and set the grades you're aiming for.",
        };

  function handleStep1Submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErrorMessage(null);
    setStep(2);
  }

  function updateSubject(index: number, patch: Partial<SubjectDraft>) {
    setSubjects((prev) =>
      prev.map((item, idx) => (idx === index ? { ...item, ...patch } : item))
    );
  }

  function addSubject() {
    setSubjects((prev) => [
      ...prev,
      {
        name: "",
        color: SUBJECT_SWATCHES[prev.length % SUBJECT_SWATCHES.length],
        strength: "Mediocre",
        goalPercentage: "",
      },
    ]);
  }

  async function handleFinishOnboarding(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErrorMessage(null);

    const supabase = createClient();

    try {
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();

      if (userError || !user) {
        setErrorMessage("Your session has expired. Please log in again.");
        return;
      }

      // Convert the displayed MM / DD / YYYY date to YYYY-MM-DD.
      let birthDateValue: string | null = null;

      if (birthDate.trim()) {
        const match = birthDate.trim().match(
          /^(\d{1,2})\s*\/\s*(\d{1,2})\s*\/\s*(\d{4})$/
        );

        if (!match) {
          setErrorMessage("Please enter your birth date as MM / DD / YYYY.");
          return;
        }

        const month = Number(match[1]);
        const day = Number(match[2]);
        const year = Number(match[3]);
        const parsedDate = new Date(Date.UTC(year, month - 1, day));

        if (
          parsedDate.getUTCFullYear() !== year ||
          parsedDate.getUTCMonth() !== month - 1 ||
          parsedDate.getUTCDate() !== day
        ) {
          setErrorMessage("Please enter a valid birth date.");
          return;
        }

        birthDateValue = `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
      }

      const validSubjects = subjects
        .filter((subject) => subject.name.trim().length > 0)
        .map((subject) => ({
          user_id: user.id,
          name: subject.name.trim(),
          color: subject.color,
          strength: subject.strength.toLowerCase(),
          goal_percentage: subject.goalPercentage.trim()
            ? Number(subject.goalPercentage)
            : null,
        }));

      if (validSubjects.length === 0) {
        setErrorMessage("Please add at least one subject.");
        return;
      }

      if (
        validSubjects.some(
          (subject) =>
            subject.goal_percentage !== null &&
            (!Number.isFinite(subject.goal_percentage) ||
              subject.goal_percentage < 0 ||
              subject.goal_percentage > 100)
        )
      ) {
        setErrorMessage("Subject grade goals must be between 0 and 100.");
        return;
      }

      // Check whether subjects were already saved, to avoid duplicates
      // if the user retries onboarding after a partial save.
      const { data: existingSubjects, error: existingError } = await supabase
        .from("subjects")
        .select("id")
        .eq("user_id", user.id)
        .limit(1);

      if (existingError) {
        setErrorMessage(existingError.message);
        return;
      }

      if (!existingSubjects || existingSubjects.length === 0) {
        const { error: subjectsError } = await supabase
          .from("subjects")
          .insert(validSubjects);

        if (subjectsError) {
          setErrorMessage(subjectsError.message);
          return;
        }
      }

      const { error: profileError } = await supabase
        .from("profiles")
        .update({
          education_level:
            educationLevel === "High school" ? "high_school" : "university",
          birth_date: birthDateValue,
          daily_goal_minutes: Number.parseInt(dailyGoal, 10),
          onboarding_completed: true,
        })
        .eq("user_id", user.id);

      if (profileError) {
        setErrorMessage(profileError.message);
        return;
      }

      router.push("/dashboard");
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "Something went wrong while saving your setup."
      );
    }
  }

  return (
    <AuthSplitShell
      rightTag="QUICK SETUP"
      posterTag={posterContent.tag}
      headline={posterContent.headline}
      subcopy={posterContent.subcopy}
    >
      <div className="space-y-5">
        {/* Step Progress Indicator */}
        <div className="space-y-2">
          <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-accent-lime">
            {step === 1 && "STEP 1 OF 4 / PROFILE"}
            {step === 2 && "STEP 2 OF 4 / SUBJECTS"}
            {step === 3 && "STEP 3 OF 4 / NOTES"}
            {step === 4 && "STEP 4 OF 4 / DEADLINES"}
          </p>
          <div className="grid grid-cols-4 gap-1.5" aria-hidden="true">
            {[1, 2, 3, 4].map((bar) => (
              <div
                key={bar}
                className={
                  bar <= step
                    ? "h-1 rounded-full bg-accent-lime"
                    : "h-1 rounded-full bg-border-subtle"
                }
              />
            ))}
          </div>
        </div>

        {step === 1 && (
          <form onSubmit={handleStep1Submit} className="space-y-4">
            <div className="space-y-1">
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-text-primary">
                Tell us about yourself
              </h2>
              <p className="text-xs text-text-muted">
                Start with the basics. You can adjust your setup later.
              </p>
            </div>

            <div className="space-y-1.5">
              <span className="block text-xs font-medium text-text-primary">
                Education level
              </span>
              <div className="grid grid-cols-2 gap-2">
                {(["High school", "University"] as EducationLevel[]).map(
                  (level) => {
                    const active = educationLevel === level;
                    return (
                      <button
                        key={level}
                        type="button"
                        onClick={() => setEducationLevel(level)}
                        className={
                          active
                            ? "py-2 px-3 rounded-md bg-accent-lime text-text-dark text-xs font-bold cursor-pointer"
                            : "py-2 px-3 rounded-md bg-bg-surface border border-[#527D72] text-text-primary text-xs font-medium hover:bg-bg-canvas cursor-pointer"
                        }
                      >
                        {active ? `${level} ✓` : level}
                      </button>
                    );
                  }
                )}
              </div>
            </div>

            <div className="space-y-1">
              <label
                htmlFor="birth-date"
                className="block text-xs font-medium text-text-primary"
              >
                Birth date
              </label>
              <input
                id="birth-date"
                type="text"
                value={birthDate}
                onChange={(e) => setBirthDate(e.target.value)}
                placeholder="MM / DD / YYYY"
                className="w-full rounded-md bg-bg-surface border border-[#527D72] px-3 py-2 text-xs sm:text-sm text-text-primary placeholder:text-text-muted/60 focus:outline-none focus:border-accent-lime"
              />
              <p className="text-[11px] text-text-muted">
                You must be at least 13. Your birth date is not shared.
              </p>
            </div>

            <div className="space-y-1">
              <label
                htmlFor="daily-goal"
                className="block text-xs font-medium text-text-primary"
              >
                Daily study goal (optional)
              </label>
              <select
                id="daily-goal"
                value={dailyGoal}
                onChange={(e) => setDailyGoal(e.target.value)}
                className="w-full rounded-md bg-bg-surface border border-[#527D72] px-3 py-2 text-xs sm:text-sm text-text-primary focus:outline-none focus:border-accent-lime"
              >
                <option value="15 minutes per day">15 minutes per day</option>
                <option value="30 minutes per day">30 minutes per day</option>
                <option value="45 minutes per day">45 minutes per day</option>
                <option value="60 minutes per day">60 minutes per day</option>
                <option value="90 minutes per day">90 minutes per day</option>
              </select>
            </div>

            <button
              type="submit"
              className="py-2 px-5 rounded-md bg-accent-lime hover:bg-accent-lime-hover text-text-dark text-xs sm:text-sm font-bold transition-colors cursor-pointer"
            >
              Continue
            </button>
          </form>
        )}

        {step === 2 && (
          <div className="space-y-4">
            <div className="space-y-1">
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-text-primary">
                Add your subjects
              </h2>
              <p className="text-xs text-text-muted">
                Add subjects, rate your confidence, and set the grades you&apos;re
                aiming for.
              </p>
            </div>

            <div className="space-y-3 max-h-[340px] overflow-y-auto pr-1">
              {subjects.map((subj, idx) => (
                <div
                  key={idx}
                  className="rounded-lg bg-[#123B36] border border-[#47796E] p-3.5 space-y-3 shadow-sm"
                >
                  <div className="space-y-1">
                    <label
                      htmlFor={`subject-name-${idx}`}
                      className="block text-xs font-medium text-text-primary"
                    >
                      Subject name
                    </label>
                    <input
                      id={`subject-name-${idx}`}
                      type="text"
                      value={subj.name}
                      onChange={(e) =>
                        updateSubject(idx, { name: e.target.value })
                      }
                      placeholder="Biology"
                      className="w-full rounded-md bg-[#183F39] border border-[#527D72] px-3 py-1.5 text-xs sm:text-sm text-text-primary placeholder:text-text-muted/60 focus:outline-none focus:border-accent-lime"
                    />
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-text-primary">
                      Subject color
                    </span>
                    <div className="flex items-center gap-2">
                      {SUBJECT_SWATCHES.map((hex) => (
                        <button
                          key={hex}
                          type="button"
                          onClick={() => updateSubject(idx, { color: hex })}
                          aria-label={`Select color ${hex}`}
                          style={{ backgroundColor: hex }}
                          className={
                            subj.color === hex
                              ? "w-5 h-5 rounded-sm ring-2 ring-text-primary cursor-pointer"
                              : "w-5 h-5 rounded-sm opacity-80 hover:opacity-100 cursor-pointer"
                          }
                        />
                      ))}
                    </div>
                  </div>

                  <div className="space-y-1">
                    <span className="block text-xs font-medium text-text-primary">
                      Strength
                    </span>
                    <div className="grid grid-cols-3 gap-1.5">
                      {(["Weak", "Mediocre", "Strong"] as StrengthLevel[]).map(
                        (level) => {
                          const selected = subj.strength === level;
                          return (
                            <button
                              key={level}
                              type="button"
                              onClick={() =>
                                updateSubject(idx, { strength: level })
                              }
                              className={
                                selected
                                  ? `py-1.5 px-2 rounded-md ${level === "Strong" ? "bg-[#B9F58C]" : level === "Mediocre" ? "bg-accent-lime" : "bg-status-red-text"} text-text-dark text-xs font-bold cursor-pointer`
                                  : `py-1.5 px-2 rounded-md bg-bg-card border border-[#527D72] ${level === "Strong" ? "text-[#B9F58C]" : level === "Mediocre" ? "text-accent-lime" : "text-status-red-text"} text-xs font-medium hover:bg-bg-canvas cursor-pointer`
                              }
                            >
                              {level}
                            </button>
                          );
                        }
                      )}
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label
                      htmlFor={`subject-goal-${idx}`}
                      className="block text-xs font-medium text-text-primary"
                    >
                      Goal percentage (optional)
                    </label>
                    <div className="flex items-center rounded-md bg-[#183F39] border border-[#527D72] px-3 py-1.5">
                      <input
                        id={`subject-goal-${idx}`}
                        type="number"
                        min={0}
                        max={100}
                        value={subj.goalPercentage}
                        onChange={(e) =>
                          updateSubject(idx, { goalPercentage: e.target.value })
                        }
                        placeholder="80"
                        className="w-full bg-transparent text-xs sm:text-sm text-text-primary placeholder:text-text-muted/60 focus:outline-none"
                      />
                      <span className="text-xs text-text-muted ml-2">%</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={addSubject}
              className="py-1.5 px-3 rounded-md bg-bg-surface border border-[#527D72] text-text-primary text-xs font-medium hover:bg-bg-canvas transition-colors cursor-pointer"
            >
              + Add another subject
            </button>

            <p className="text-[11px] text-text-muted">
              You can edit strengths and goals any time.
            </p>

            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="py-2 px-4 rounded-md bg-bg-surface border border-[#527D72] text-text-primary text-xs sm:text-sm font-medium hover:bg-bg-canvas cursor-pointer"
              >
                Back
              </button>
              <button
                type="button"
                onClick={() => setStep(3)}
                className="py-2 px-5 rounded-md bg-accent-lime hover:bg-accent-lime-hover text-text-dark text-xs sm:text-sm font-bold transition-colors cursor-pointer"
              >
                Continue
              </button>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-4">
            <div className="space-y-1">
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-text-primary">
                Upload notes (optional)
              </h2>
              <p className="text-xs text-text-muted">
                You can skip this step and upload PDF, DOCX, PPTX, TXT, or image
                files later.
              </p>
            </div>

            <div className="rounded-lg bg-bg-surface border border-[#527D72] p-4 space-y-2">
              <label className="flex items-center gap-2 text-xs text-text-primary cursor-pointer">
                <input
                  type="checkbox"
                  checked={skipNotes}
                  onChange={(e) => setSkipNotes(e.target.checked)}
                  className="accent-[#C6F035]"
                />
                <span>Skip note uploads for now</span>
              </label>
              <p className="text-[11px] text-text-muted">
                Supported formats: PDF, DOCX, PPTX, TXT, and images up to 20 MB.
              </p>
            </div>

            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => setStep(2)}
                className="py-2 px-4 rounded-md bg-bg-surface border border-[#527D72] text-text-primary text-xs sm:text-sm font-medium hover:bg-bg-canvas cursor-pointer"
              >
                Back
              </button>
              <button
                type="button"
                onClick={() => setStep(4)}
                className="py-2 px-5 rounded-md bg-accent-lime hover:bg-accent-lime-hover text-text-dark text-xs sm:text-sm font-bold transition-colors cursor-pointer"
              >
                Continue
              </button>
            </div>
          </div>
        )}

        {step === 4 && (
          <form onSubmit={handleFinishOnboarding} className="space-y-4">
            <div className="space-y-1">
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-text-primary">
                Add an upcoming deadline
              </h2>
              <p className="text-xs text-text-muted">
                Optional—you can add or sync deadlines anytime on your dashboard.
              </p>
            </div>

            <div className="space-y-1">
              <label
                htmlFor="deadline-title"
                className="block text-xs font-medium text-text-primary"
              >
                Deadline title (optional)
              </label>
              <input
                id="deadline-title"
                type="text"
                value={deadlineTitle}
                onChange={(e) => setDeadlineTitle(e.target.value)}
                placeholder="Cell respiration exam"
                className="w-full rounded-md bg-bg-surface border border-[#527D72] px-3 py-2 text-xs sm:text-sm text-text-primary placeholder:text-text-muted/60 focus:outline-none focus:border-accent-lime"
              />
            </div>

            <div className="space-y-1">
              <label
                htmlFor="deadline-date"
                className="block text-xs font-medium text-text-primary"
              >
                Due date (optional)
              </label>
              <input
                id="deadline-date"
                type="date"
                value={deadlineDate}
                onChange={(e) => setDeadlineDate(e.target.value)}
                className="w-full rounded-md bg-bg-surface border border-[#527D72] px-3 py-2 text-xs sm:text-sm text-text-primary focus:outline-none focus:border-accent-lime"
              />
            </div>

            {errorMessage && (
              <p className="text-xs text-status-red-text">{errorMessage}</p>
            )}

            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => setStep(3)}
                className="py-2 px-4 rounded-md bg-bg-surface border border-[#527D72] text-text-primary text-xs sm:text-sm font-medium hover:bg-bg-canvas cursor-pointer"
              >
                Back
              </button>
              <button
                type="submit"
                className="py-2 px-5 rounded-md bg-accent-lime hover:bg-accent-lime-hover text-text-dark text-xs sm:text-sm font-bold transition-colors cursor-pointer"
              >
                Go to dashboard
              </button>
            </div>
          </form>
        )}
      </div>
    </AuthSplitShell>
  );
}


