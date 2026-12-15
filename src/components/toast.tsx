"use client";

import type { ReactNode } from "react";

interface ToastStackProps {
  children: ReactNode;
  offsetForTray?: boolean;
}

/**
 * Shared floating toast container positioned above the mobile bottom navigation bar
 * and docked bottom-right on sm+ viewports.
 */
export function ToastStack({
  children,
  offsetForTray = false,
}: ToastStackProps) {
  return (
    <div
      className={`fixed inset-x-4 z-50 space-y-2 sm:right-6 sm:left-auto sm:w-full sm:max-w-md ${
        offsetForTray
          ? "bottom-[calc(9.5rem+env(safe-area-inset-bottom))] sm:bottom-24"
          : "bottom-[calc(4.75rem+env(safe-area-inset-bottom))] sm:bottom-6"
      }`}
    >
      {children}
    </div>
  );
}

interface UndoToastProps {
  children: ReactNode;
  onUndo: () => void;
  actionLabel?: string;
}

/**
 * Polite live-region status toast with an undo action button.
 */
export function UndoToast({
  children,
  onUndo,
  actionLabel = "Deshacer",
}: UndoToastProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex items-center justify-between gap-3 rounded-2xl border border-toast-border bg-toast px-4 py-3 text-xs text-toast-ink shadow-xs dark:shadow-lg"
    >
      <span className="truncate">{children}</span>
      <button
        type="button"
        onClick={onUndo}
        className="min-h-9 shrink-0 cursor-pointer rounded-lg bg-toast-action px-3 py-1.5 font-semibold text-toast-action-ink transition hover:bg-toast-action-hover"
      >
        {actionLabel}
      </button>
    </div>
  );
}

interface ErrorToastProps {
  message: string;
  onDismiss: () => void;
  dismissLabel?: string;
}

/**
 * Dismissible alert toast for recoverable action failures.
 */
export function ErrorToast({
  message,
  onDismiss,
  dismissLabel = "Cerrar",
}: ErrorToastProps) {
  return (
    <div
      role="alert"
      className="flex items-center justify-between gap-3 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800 shadow-xs dark:border-red-900/70 dark:bg-red-950/90 dark:text-red-200"
    >
      <span>{message}</span>
      <button
        type="button"
        onClick={onDismiss}
        className="min-h-9 shrink-0 cursor-pointer rounded-lg px-2 py-1 font-semibold underline underline-offset-2"
      >
        {dismissLabel}
      </button>
    </div>
  );
}
