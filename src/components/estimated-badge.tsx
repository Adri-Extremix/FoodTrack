"use client";

import { useEffect, useRef, useState } from "react";

export function EstimatedBadge() {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLSpanElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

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
    <span ref={containerRef} className="inline-flex flex-col items-start">
      <button
        ref={buttonRef}
        type="button"
        aria-expanded={open}
        aria-label="Precio estimado: ver explicación"
        onClick={(e) => {
          e.stopPropagation();
          setOpen((v) => !v);
        }}
        className="inline-flex min-h-11 cursor-pointer items-center rounded-full bg-amber-100 px-2.5 py-1 text-[11px] font-semibold text-amber-800 transition hover:bg-amber-200 sm:min-h-0 sm:px-2 sm:py-0.5"
      >
        Estimado ?
      </button>
      {open && (
        <span
          role="note"
          className="mt-1.5 block max-w-xs rounded-xl border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-[11px] font-normal text-amber-900"
        >
          Precio habitual estimado tras finalizar una oferta semanal.
        </span>
      )}
    </span>
  );
}
