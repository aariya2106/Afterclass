"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { AuthSplitShell } from "@/components/AuthSplitShell";
import { createClient } from "@/lib/supabase/client";

export default function LoginPage() {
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
      const { error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (error) {
        throw error;
      }

      window.location.assign("/dashboard");
    } catch (err) {
      setStatusMessage(
        err instanceof Error ? err.message : "Could not sign in."
      );
      setSubmitting(false);
    }
  }

  async function handleGoogleSignIn() {
    setSubmitting(true);
    setStatusMessage(null);

    try {
      const supabase = createClient();
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: `${window.location.origin}/auth/callback?next=/dashboard`,
        },
      });

      if (error) {
        throw error;
      }
    } catch (err) {
      setStatusMessage(
        err instanceof Error ? err.message : "Could not continue with Google."
      );
      setSubmitting(false);
    }
  }

  return (
    <AuthSplitShell
      rightTag="STUDY WORKSPACE"
      posterTag="AFTERCLASS / STUDY WORKSPACE"
      headline={"Make today\ncount."}
      subcopy="Pick up your deadlines, flashcards, and focus streak right where you left off."
    >
      <div className="space-y-5">
        <div className="space-y-1.5">
          <p className="text-[10px] font-black uppercase tracking-[0.16em] text-[#1A625C]">
            WELCOME BACK
          </p>
          <h2 className="text-3xl font-black tracking-tight text-[#0E2E2A]">
            Sign in
          </h2>
          <p className="text-xs text-[#2F544E] sm:text-sm">
            Continue to your study workspace.
          </p>
        </div>

        <button
          type="button"
          onClick={handleGoogleSignIn}
          className="flex w-full cursor-pointer items-center justify-center rounded-xl border-2 border-[#0E2E2A] bg-[#FFF6CA] px-4 py-2.5 text-xs font-bold text-[#0E2E2A] shadow-[3px_3px_0_#0E2E2A] transition hover:-translate-x-0.5 hover:-translate-y-0.5 hover:bg-[#FFF9D6] sm:text-sm"
        >
          <span className="inline-flex items-center justify-center gap-2.5">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 48 48"
              className="h-[17px] w-[17px]"
              aria-hidden="true"
            >
              <path fill="#4285F4" d="M43.6 24.5c0-1.4-.1-2.8-.4-4.1H24v7.8h11a9.4 9.4 0 0 1-4.1 6.2v5.1h6.6c3.9-3.6 6.1-8.9 6.1-15Z" />
              <path fill="#34A853" d="M24 44c5.5 0 10.1-1.8 13.5-4.9l-6.6-5.1c-1.8 1.2-4.1 2-6.9 2-5.3 0-9.8-3.6-11.4-8.4H5.8v5.3A20 20 0 0 0 24 44Z" />
              <path fill="#FBBC05" d="M12.6 27.6a12 12 0 0 1 0-7.2v-5.3H5.8a20 20 0 0 0 0 17.8l6.8-5.3Z" />
              <path fill="#EA4335" d="M24 12c3 0 5.7 1 7.8 3.1l5.8-5.8A19.4 19.4 0 0 0 24 4 20 20 0 0 0 5.8 15.1l6.8 5.3C14.2 15.6 18.7 12 24 12Z" />
            </svg>
            <span>Continue with Google</span>
          </span>
        </button>

        <div className="flex w-full items-center gap-3">
          <div className="flex-1 border-t-2 border-[#0E2E2A]/20" />
          <span className="shrink-0 whitespace-nowrap text-[10px] font-black uppercase tracking-[0.14em] text-[#2F544E]">
            OR USE YOUR EMAIL
          </span>
          <div className="flex-1 border-t-2 border-[#0E2E2A]/20" />
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label
              htmlFor="login-email"
              className="block text-xs font-bold text-[#0E2E2A]"
            >
              Email address
            </label>
            <input
              id="login-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full rounded-xl border-2 border-[#0E2E2A] bg-[#FFFDF5] px-3.5 py-2.5 text-xs text-[#0E2E2A] placeholder:text-[#2F544E]/60 focus:border-[#216E69] focus:bg-white focus:outline-none sm:text-sm"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="login-password"
              className="block text-xs font-bold text-[#0E2E2A]"
            >
              Password
            </label>
            <input
              id="login-password"
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              className="w-full rounded-xl border-2 border-[#0E2E2A] bg-[#FFFDF5] px-3.5 py-2.5 text-xs text-[#0E2E2A] placeholder:text-[#2F544E]/60 focus:border-[#216E69] focus:bg-white focus:outline-none sm:text-sm"
            />
          </div>

          <div className="flex justify-start">
            <Link
              href="/signup"
              className="text-xs font-bold text-[#1A625C] hover:underline"
            >
              Forgot password?
            </Link>
          </div>

          {statusMessage && (
            <p
              role="status"
              className="rounded-xl border-2 border-[#C9413B] bg-[#FDE4E2] px-3.5 py-2.5 text-xs font-bold text-[#A62620]"
            >
              {statusMessage}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full cursor-pointer rounded-xl border-2 border-[#0E2E2A] bg-[#216E69] px-4 py-3 text-xs font-black text-[#FFFDF5] shadow-[4px_4px_0_#0E2E2A] transition hover:-translate-x-0.5 hover:-translate-y-0.5 hover:bg-[#195955] hover:shadow-[5px_5px_0_#0E2E2A] disabled:opacity-60 sm:text-sm"
          >
            {submitting ? "Signing in..." : "Sign in ↗"}
          </button>
        </form>

        <p className="pt-1 text-xs font-medium text-[#2F544E]">
          New here?{" "}
          <Link
            href="/signup"
            className="font-black text-[#1A625C] hover:underline"
          >
            Create an account ↗
          </Link>
        </p>
      </div>
    </AuthSplitShell>
  );
}
