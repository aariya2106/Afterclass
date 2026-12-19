"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";

export default function AccountCard() {
  const [displayName, setDisplayName] = useState("Student");
  const [streak, setStreak] = useState(0);

  useEffect(() => {
    async function loadAccount() {
      const supabase = createClient();

      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) return;

      const [profileRes, activityRes] = await Promise.all([
        supabase
          .from("profiles")
          .select("display_name")
          .eq("user_id", user.id)
          .maybeSingle(),

        supabase
          .from("activity_days")
          .select("date, app_opened, tasks, study_minutes, cards")
          .eq("user_id", user.id)
          .order("date", { ascending: false })
          .limit(365),
      ]);

      const name =
        profileRes.data?.display_name?.trim() ||
        user.user_metadata?.full_name ||
        user.email?.split("@")[0] ||
        "Student";

      setDisplayName(String(name));

      const pointsByDate = new Map<string, number>();

      for (const day of activityRes.data ?? []) {
        const points =
          (day.app_opened ? 1 : 0) +
          Math.min(day.tasks ?? 0, 5) * 2 +
          Math.floor((day.study_minutes ?? 0) / 10) +
          Math.floor((day.cards ?? 0) / 10);

        pointsByDate.set(String(day.date).slice(0, 10), points);
      }

      let currentStreak = 0;
      const cursor = new Date();
      cursor.setHours(0, 0, 0, 0);

      for (let i = 0; i < 365; i++) {
        const key = [
          cursor.getFullYear(),
          String(cursor.getMonth() + 1).padStart(2, "0"),
          String(cursor.getDate()).padStart(2, "0"),
        ].join("-");
        const points = pointsByDate.get(key) ?? 0;

        if (points > 0) {
          currentStreak++;
        } else if (i > 0) {
          break;
        }

        cursor.setDate(cursor.getDate() - 1);
      }

      setStreak(currentStreak);
    }

    void loadAccount();
  }, []);

  const initial = displayName.trim().charAt(0).toUpperCase() || "S";

  return (
    <Link
      href="/settings"
      aria-label={`Account settings for ${displayName}`}
      className="mt-auto border-t border-border-subtle p-4 block"
    >
      <div className="flex items-center gap-3 rounded-xl bg-bg-olive px-3 py-2.5 transition hover:bg-bg-card">
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-accent-mint text-sm font-black text-text-dark">
          {initial}
        </div>

        <div className="min-w-0 flex-1">
          <p className="truncate text-xs font-bold text-text-primary">
            {displayName}
          </p>
          <p className="mt-0.5 text-[10px] font-semibold text-accent-lime">
            {streak}-day streak
          </p>
        </div>
      </div>
    </Link>
  );
}