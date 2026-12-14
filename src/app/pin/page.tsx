"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useRef, useState, type FormEvent } from "react";
import { FoodTrackLoader } from "@/components/foodtrack-loader";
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
    <div className="mx-auto mt-16 max-w-sm rounded-2xl border border-line bg-surface p-6 shadow-xs">
      <div className="mb-4 text-center">
        <FoodTrackLogoBadge
          className="h-10 w-10 rounded-xl"
          iconClassName="h-7 w-7"
        />
        <h1 className="mt-2 text-lg font-bold text-ink">FoodTrack</h1>
        <p className="text-xs text-ink-muted">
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
            className="min-h-11 w-full rounded-xl border border-line-strong bg-surface-recessed px-16 py-2.5 text-center text-base tracking-widest text-ink placeholder:text-ink-muted transition focus:border-line-focus focus:bg-surface"
          />
          <button
            type="button"
            aria-pressed={showPin}
            aria-label={showPin ? "Ocultar PIN" : "Mostrar PIN"}
            onClick={() => setShowPin((v) => !v)}
            className="absolute inset-y-0 right-1 flex min-h-11 cursor-pointer items-center rounded-lg px-2.5 text-xs font-medium text-ink-secondary transition hover:bg-surface-hover hover:text-ink"
          >
            {showPin ? "Ocultar" : "Mostrar"}
          </button>
        </div>

        <p id="pin-help" className="text-center text-xs text-ink-muted">
          PIN compartido de casa. Si no lo recuerdas, pídeselo a quien configuró
          FoodTrack.
        </p>

        {error && (
          <p
            id="pin-error"
            role="alert"
            className="text-center text-xs font-medium text-red-600 dark:text-red-400"
          >
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={submitting || !pin.trim()}
          className="min-h-11 w-full cursor-pointer rounded-xl bg-control-primary py-2.5 text-sm font-semibold text-control-primary-ink transition hover:bg-control-primary-hover active:translate-y-px disabled:cursor-not-allowed disabled:opacity-50"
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
        <FoodTrackLoader
          label="Cargando acceso..."
          className="min-h-[75dvh]"
        />
      }
    >
      <PinForm />
    </Suspense>
  );
}
