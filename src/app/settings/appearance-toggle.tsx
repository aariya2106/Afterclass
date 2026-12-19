"use client";

import { useEffect, useState } from "react";
import { Sun, Moon } from "lucide-react";

type ThemeChoice = "light" | "dark";

const THEME_STORAGE_KEY = "afterclass.theme";

function applyTheme(theme: ThemeChoice) {
  document.documentElement.dataset.theme = theme;
  document.documentElement.style.colorScheme = theme;
}

export default function AppearanceToggle() {
  const [theme, setTheme] = useState<ThemeChoice>("dark");

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
      const initial: ThemeChoice = saved === "light" ? "light" : "dark";
      setTheme(initial);
      applyTheme(initial);
    } catch {
      applyTheme("dark");
    }

    function handleStorage(event: StorageEvent) {
      if (event.key !== THEME_STORAGE_KEY) return;
      const next: ThemeChoice = event.newValue === "light" ? "light" : "dark";
      setTheme(next);
      applyTheme(next);
    }

    window.addEventListener("storage", handleStorage);
    return () => window.removeEventListener("storage", handleStorage);
  }, []);

  function selectTheme(next: ThemeChoice) {
    setTheme(next);
    applyTheme(next);
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // Ignore storage errors in restricted browsing modes.
    }
  }

  const choices = [
    {
      value: "light" as const,
      label: "Light",
      description: "Bright and airy",
      Icon: Sun,
    },
    {
      value: "dark" as const,
      label: "Dark",
      description: "Easy on the eyes",
      Icon: Moon,
    },
  ];

  return (
    <div className="grid grid-cols-2 gap-3">
      {choices.map(({ value, label, description, Icon }) => {
        const selected = theme === value;

        return (
          <button
            key={value}
            type="button"
            aria-pressed={selected}
            onClick={() => selectTheme(value)}
            className={`flex items-center gap-3 rounded-xl border p-4 text-left transition ${
              selected
                ? "border-accent-mint bg-bg-olive text-accent-mint shadow-sm"
                : "border-border-subtle bg-bg-surface text-text-primary hover:border-accent-mint/60"
            }`}
          >
            <span
              className={`flex size-10 shrink-0 items-center justify-center rounded-lg ${
                selected
                  ? "bg-accent-mint/15"
                  : "bg-bg-card"
              }`}
            >
              <Icon size={19} />
            </span>

            <span className="min-w-0">
              <span className="block text-sm font-bold">{label}</span>
              <span className="mt-1 block text-[10px] text-text-muted">
                {description}
              </span>
              {selected && (
                <span className="mt-1 block text-[10px] font-bold text-accent-mint">
                  Selected
                </span>
              )}
            </span>
          </button>
        );
      })}
    </div>
  );
}
