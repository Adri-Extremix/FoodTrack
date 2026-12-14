"use client";

import { useEffect, useId, useRef, useState } from "react";

export function EstimatedBadge() {
  const [open, setOpen] = useState(false);
  const [alignRight, setAlignRight] = useState(false);
  const containerRef = useRef<HTMLSpanElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const noteId = useId();

  useEffect(() => {
    if (!open) return;

    function onPointerDown(event: PointerEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    }

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
        buttonRef.current?.focus();
      }
    }

    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  return (
    <span
      ref={containerRef}
      onBlur={(e) => {
        if (
          open &&
          !containerRef.current?.contains(e.relatedTarget as Node | null)
        ) {
          setOpen(false);
        }
      }}
      className="relative inline-flex flex-col items-start"
    >
      <button
        ref={buttonRef}
        type="button"
        aria-expanded={open}
        aria-controls={open ? noteId : undefined}
        aria-label="Precio estimado: ver explicación"
        onClick={(e) => {
          e.stopPropagation();
          if (!open) {
            const rect = buttonRef.current?.getBoundingClientRect();
            setAlignRight(
              Boolean(rect && rect.left + 224 > window.innerWidth - 16),
            );
          }
          setOpen((v) => !v);
        }}
        className="relative inline-flex cursor-pointer items-center rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold leading-tight text-amber-800 transition hover:bg-amber-200 dark:bg-amber-950/80 dark:text-amber-300 dark:ring-1 dark:ring-inset dark:ring-amber-800/60 dark:hover:bg-amber-900/80 after:absolute after:-inset-x-1 after:-inset-y-2.5 after:content-[''] sm:after:hidden"
      >
        Estimado ?
      </button>
      {open && (
        <span
          id={noteId}
          role="note"
          className={`absolute top-full z-30 mt-1.5 block w-56 max-w-[calc(100vw-2rem)] rounded-xl border border-amber-200 bg-amber-50 px-2.5 py-2 text-[11px] font-normal leading-snug text-amber-900 shadow-xs dark:border-amber-800/70 dark:bg-amber-950 dark:text-amber-200 ${
            alignRight ? "right-0" : "left-0"
          }`}
        >
          Precio habitual estimado tras finalizar una oferta semanal.
        </span>
      )}
    </span>
  );
}
