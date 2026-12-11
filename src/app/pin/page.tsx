"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState, type FormEvent } from "react";

function PinForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [pin, setPin] = useState("");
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
        const data = (await res.json()) as { error?: string };
        setError(data.error ?? "PIN incorrecto");
        return;
      }

      const nextPath = searchParams.get("next");
      const safeNext =
        nextPath && nextPath.startsWith("/") && !nextPath.startsWith("//")
          ? nextPath
          : "/";
      router.push(safeNext);
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto mt-16 max-w-sm rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
      <div className="mb-4 text-center">
        <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-600 text-sm font-extrabold text-white">
          FT
        </span>
        <h1 className="mt-2 text-lg font-bold text-slate-900">FoodTrack</h1>
        <p className="text-xs text-slate-500">
          Introduce el PIN de casa para acceder
        </p>
      </div>

      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3">
        <input
          type="password"
          inputMode="numeric"
          autoFocus
          value={pin}
          onChange={(e) => setPin(e.target.value)}
          placeholder="PIN de acceso"
          className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-center text-base tracking-widest outline-none focus:border-slate-900"
        />

        {error && (
          <p className="text-center text-xs font-medium text-red-600">{error}</p>
        )}

        <button
          type="submit"
          disabled={submitting || !pin.trim()}
          className="w-full rounded-xl bg-slate-900 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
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
