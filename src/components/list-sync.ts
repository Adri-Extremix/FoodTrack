export const SHOPPING_LIST_EVENT = "foodtrack:list-changed";

export function notifyShoppingListChanged(uncheckedCount?: number) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(
    new CustomEvent<{ uncheckedCount?: number }>(SHOPPING_LIST_EVENT, {
      detail: { uncheckedCount },
    }),
  );
}
