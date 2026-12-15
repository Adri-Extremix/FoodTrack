import { Suspense } from "react";
import { FoodTrackLoader } from "@/components/foodtrack-loader";
import { ProductsView } from "@/components/products-view";

export default function ProductsPage() {
  return (
    <Suspense fallback={<FoodTrackLoader label="Cargando productos..." />}>
      <ProductsView />
    </Suspense>
  );
}
