"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useRef, useState, type FormEvent } from "react";
import { FoodTrackLogoBadge } from "@/components/foodtrack-logo";
import { sanitizeNextPath } from "@/lib/redirect";

function PinForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const pinInputRef = useRef<HTMLInputElement>(null);
  const [pin, setPin] = useState("");
  const [showPin, setShowPin] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setSubmitting(true);
    setError(null);

    try {
      const res = await fetch("/api/auth/pin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pin }),
      });

      if (!res.ok) {
        let message = "PIN incorrecto";
        try {
          const data = (await res.json()) as { error?: string };
          if (data.error) message = data.error;
        } catch {
          message = "No se pudo validar el PIN. Inténtalo de nuevo.";
        }
        setError(message);
        requestAnimationFrame(() => {
          pinInputRef.current?.focus();
          pinInputRef.current?.select();
        });
        return;
      }

      const safeNext = sanitizeNextPath(searchParams.get("next"));
      router.push(safeNext);
      router.refresh();
    } catch {
      setError("No se pudo conectar. Comprueba tu conexión e inténtalo de nuevo.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto mt-16 max-w-sm rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
      <div className="mb-4 text-center">
        <FoodTrackLogoBadge
          className="h-10 w-10 rounded-xl"
          iconClassName="h-7 w-7"
        />
        <h1 className="mt-2 text-lg font-bold text-slate-900">FoodTrack</h1>
        <p className="text-xs text-slate-500">
          Introduce el PIN de casa para acceder
        </p>
      </div>

      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3">
        <div className="relative">
          <input
            ref={pinInputRef}
            type={showPin ? "text" : "password"}
            autoComplete="current-password"
            aria-label="PIN de acceso"
            aria-describedby={error ? "pin-error pin-help" : "pin-help"}
            aria-invalid={Boolean(error)}
            autoFocus
            value={pin}
            onChange={(e) => {
              setPin(e.target.value);
              if (error) setError(null);
            }}
            placeholder="PIN de acceso"
            className="min-h-11 w-full rounded-xl border border-slate-300 px-16 py-2.5 text-center text-base tracking-widest text-slate-900 placeholder:text-slate-500 transition focus:border-slate-900"
          />
          <button
            type="button"
            aria-pressed={showPin}
            aria-label={showPin ? "Ocultar PIN" : "Mostrar PIN"}
            onClick={() => setShowPin((v) => !v)}
            className="absolute inset-y-0 right-1 flex min-h-11 cursor-pointer items-center rounded-lg px-2.5 text-xs font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
          >
            {showPin ? "Ocultar" : "Mostrar"}
          </button>
        </div>

        <p id="pin-help" className="text-center text-xs text-slate-500">
          PIN compartido de casa. Si no lo recuerdas, pídeselo a quien configuró
          FoodTrack.
        </p>

        {error && (
          <p
            id="pin-error"
            role="alert"
            className="text-center text-xs font-medium text-red-600"
          >
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={submitting || !pin.trim()}
          className="min-h-11 w-full cursor-pointer rounded-xl bg-slate-900 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800 active:translate-y-px disabled:cursor-not-allowed disabled:opacity-50"
        >
          {submitting ? "Comprobando..." : "Entrar"}
        </button>
      </form>
    </div>
  );
}

export default function PinPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto mt-16 max-w-sm rounded-2xl border border-slate-200 bg-white p-6 text-center text-xs text-slate-500">
          Cargando...
        </div>
      }
    >
      <PinForm />
    </Suspense>
  );
}
