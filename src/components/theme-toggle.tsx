"use client";

import { useEffect, useSyncExternalStore } from "react";
import {
  applyThemePreference,
  parseThemePreference,
  THEME_STORAGE_KEY,
  type ThemePreference,
} from "@/lib/theme";

const THEME_CHANGE_EVENT = "foodtrack:theme-changed";

const OPTIONS: Array<{
  value: ThemePreference;
  label: string;
}> = [
  { value: "light", label: "Modo claro" },
  { value: "dark", label: "Modo oscuro" },
  { value: "system", label: "Tema del sistema" },
];

function readThemeSnapshot(): ThemePreference {
  try {
    return parseThemePreference(
      window.localStorage.getItem(THEME_STORAGE_KEY),
    );
  } catch {
    return "system";
  }
}

function getServerSnapshot(): ThemePreference | null {
  return null;
}

function subscribeToTheme(callback: () => void): () => void {
  const onStorage = (event: StorageEvent) => {
    if (event.key === null || event.key === THEME_STORAGE_KEY) {
      callback();
    }
  };
  window.addEventListener("storage", onStorage);
  window.addEventListener(THEME_CHANGE_EVENT, callback);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(THEME_CHANGE_EVENT, callback);
  };
}

function ThemeIcon({ value }: { value: ThemePreference }) {
  if (value === "light") {
    return (
      <svg
        aria-hidden="true"
        viewBox="0 0 16 16"
        fill="none"
        className="h-3.5 w-3.5"
      >
        <circle
          cx="8"
          cy="8"
          r="3"
          stroke="currentColor"
          strokeWidth="1.5"
        />
        <path
          d="M8 1.75v1.5M8 12.75v1.5M1.75 8h1.5M12.75 8h1.5M3.58 3.58l1.06 1.06M11.36 11.36l1.06 1.06M12.42 3.58l-1.06 1.06M4.64 11.36l-1.06 1.06"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
      </svg>
    );
  }

  if (value === "dark") {
    return (
      <svg
        aria-hidden="true"
        viewBox="0 0 16 16"
        fill="none"
        className="h-3.5 w-3.5"
      >
        <path
          d="M13.25 9.75A5.5 5.5 0 0 1 6.25 2.75a5.5 5.5 0 1 0 7 7Z"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }

  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 16 16"
      fill="none"
      className="h-3.5 w-3.5"
    >
      <rect
        x="2"
        y="2.75"
        width="12"
        height="8.5"
        rx="1.5"
        stroke="currentColor"
        strokeWidth="1.5"
      />
      <path
        d="M5.75 13.25h4.5M8 11.25v2"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function ThemeToggle() {
  const preference = useSyncExternalStore<ThemePreference | null>(
    subscribeToTheme,
    readThemeSnapshot,
    getServerSnapshot,
  );

  useEffect(() => {
    if (preference === null) return;
    applyThemePreference(preference);

    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const handleMediaChange = () => {
      if (preference === "system") {
        applyThemePreference("system");
      }
    };

    media.addEventListener("change", handleMediaChange);
    return () => {
      media.removeEventListener("change", handleMediaChange);
    };
  }, [preference]);

  function selectTheme(next: ThemePreference) {
    applyThemePreference(next);
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // Ignore storage quota / private mode errors
    }
    window.dispatchEvent(new Event(THEME_CHANGE_EVENT));
  }

  return (
    <div
      role="group"
      aria-label="Apariencia"
      className="inline-flex shrink-0 items-center gap-0.5 rounded-xl border border-line bg-surface-muted p-0.5"
    >
      {OPTIONS.map((option) => {
        const active = preference === option.value;
        return (
          <button
            key={option.value}
            type="button"
            title={option.label}
            aria-label={option.label}
            aria-pressed={active}
            onClick={() => selectTheme(option.value)}
            className={`inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg transition sm:h-7 sm:w-7 ${
              active
                ? "bg-surface text-ink shadow-xs dark:bg-surface-recessed"
                : "text-ink-muted hover:text-ink"
            }`}
          >
            <ThemeIcon value={option.value} />
          </button>
        );
      })}
    </div>
  );
}
