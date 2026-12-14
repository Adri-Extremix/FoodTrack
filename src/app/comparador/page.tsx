import { Suspense } from "react";
import { ComparatorView } from "@/components/comparator-view";
import { FoodTrackLoader } from "@/components/foodtrack-loader";

export default function ComparatorPage() {
  return (
    <Suspense fallback={<FoodTrackLoader label="Cargando comparador..." />}>
      <ComparatorView />
    </Suspense>
  );
}
