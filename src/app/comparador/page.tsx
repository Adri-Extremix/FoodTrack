import { Suspense } from "react";
import { ComparatorView } from "@/components/comparator-view";

export default function ComparatorPage() {
  return (
    <Suspense
      fallback={
        <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center text-xs text-slate-500">
          Cargando comparador...
        </div>
      }
    >
      <ComparatorView />
    </Suspense>
  );
}
