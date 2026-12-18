"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { AuthSplitShell } from "@/components/AuthSplitShell";
import { createClient } from "@/lib/supabase/client";

export default function SignupPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSubmitting(true);
    setStatusMessage(null);

    try {
      const supabase = createClient();
      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
      });

      if (error) {
        throw error;
      }

      if (!data.session) {
        setStatusMessage(
          "Account created. Please check your email to confirm your account before signing in."
        );
        return;
      }

      router.push("/onboarding");
      router.refresh();
    } catch (err) {
      setStatusMessage(
        err instanceof Error ? err.message : "Could not create account."
      );
    } finally {
      setSubmitting(false);
    }
  }

  function handleGoogleSignUp() {
    setStatusMessage(null);
    setStatusMessage("Google sign-in will be wired in the Google OAuth step.");
  }

  return (
    <AuthSplitShell
      rightTag="STUDY WORKSPACE"
      posterTag="AFTERCLASS / STUDY WORKSPACE"
      headline={"Less scattered.\nMore focused."}
      subcopy="A study space for your deadlines, notes, and progress."
    >
      <div className="space-y-5">
        <div className="space-y-1">
          <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-accent-lime">
            GET STARTED / FREE FOR STUDENTS
          </p>
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-text-primary">
            Create your account
          </h2>
          <p className="text-xs sm:text-sm text-text-muted">
            Set up a workspace for your classes and study time.
          </p>
        </div>

        <button
          type="button"
          onClick={handleGoogleSignUp}
          className="w-full flex items-center justify-center py-2.5 px-4 rounded-md bg-bg-surface border border-[#527D72] text-text-primary text-xs sm:text-sm font-medium hover:bg-bg-olive transition-colors cursor-pointer"
        >
          <span className="inline-flex items-center justify-center gap-2.5">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 48 48"
              className="w-[17px] h-[17px]"
              aria-hidden="true"
            >
              <path fill="#4285F4" d="M43.6 24.5c0-1.4-.1-2.8-.4-4.1H24v7.8h11a9.4 9.4 0 0 1-4.1 6.2v5.1h6.6c3.9-3.6 6.1-8.9 6.1-15Z"/>
              <path fill="#34A853" d="M24 44c5.5 0 10.1-1.8 13.5-4.9l-6.6-5.1c-1.8 1.2-4.1 2-6.9 2-5.3 0-9.8-3.6-11.4-8.4H5.8v5.3A20 20 0 0 0 24 44Z"/>
              <path fill="#FBBC05" d="M12.6 27.6a12 12 0 0 1 0-7.2v-5.3H5.8a20 20 0 0 0 0 17.8l6.8-5.3Z"/>
              <path fill="#EA4335" d="M24 12c3 0 5.7 1 7.8 3.1l5.8-5.8A19.4 19.4 0 0 0 24 4 20 20 0 0 0 5.8 15.1l6.8 5.3C14.2 15.6 18.7 12 24 12Z"/>
            </svg>
            <span>Continue with Google</span>
          </span>
        </button>

        <div className="flex items-center gap-3 w-full">
          <div className="flex-1 border-t border-[#527D72]" />
          <span className="shrink-0 whitespace-nowrap text-[10px] font-medium uppercase tracking-[0.14em] text-text-muted">
            OR USE YOUR EMAIL
          </span>
          <div className="flex-1 border-t border-[#527D72]" />
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div className="space-y-1">
            <label
              htmlFor="signup-email"
              className="block text-xs font-medium text-text-primary"
            >
              Email address
            </label>
            <input
              id="signup-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full rounded-md bg-bg-surface border border-border-subtle px-3 py-2 text-xs sm:text-sm text-text-primary placeholder:text-text-muted/60 focus:outline-none focus:border-accent-lime"
            />
          </div>

          <div className="space-y-1">
            <label
              htmlFor="signup-password"
              className="block text-xs font-medium text-text-primary"
            >
              Password
            </label>
            <input
              id="signup-password"
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Create a password"
              className="w-full rounded-md bg-bg-surface border border-border-subtle px-3 py-2 text-xs sm:text-sm text-text-primary placeholder:text-text-muted/60 focus:outline-none focus:border-accent-lime"
            />
          </div>

          {statusMessage && (
            <p
              role="status"
              className="text-xs rounded-md bg-bg-olive border border-border-subtle px-3 py-2 text-accent-lime"
            >
              {statusMessage}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2 px-4 rounded-md bg-accent-lime hover:bg-accent-lime-hover text-text-dark text-xs sm:text-sm font-bold transition-colors disabled:opacity-60 cursor-pointer"
          >
            {submitting ? "Creating account..." : "Create account"}
          </button>
        </form>

        <div className="space-y-1.5 pt-0.5">
          <p className="text-xs text-text-muted">
            Already have an account?{" "}
            <Link
              href="/login"
              className="text-accent-lime hover:underline font-semibold"
            >
              Sign in &#8599;
            </Link>
          </p>
          <p className="text-[11px] leading-relaxed text-text-muted/80">
            For students aged 13 and over. Google sign-up requests basic profile
            access only.
          </p>
        </div>
      </div>
    </AuthSplitShell>
  );
}

