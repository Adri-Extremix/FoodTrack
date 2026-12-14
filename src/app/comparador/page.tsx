import { Suspense } from "react";
import { ComparatorView } from "@/components/comparator-view";

export default function ComparatorPage() {
  return (
    <Suspense
      fallback={
        <div className="rounded-2xl border border-line bg-surface p-6 text-center text-xs text-ink-muted">
          Cargando comparador...
        </div>
      }
    >
      <ComparatorView />
    </Suspense>
  );
}
