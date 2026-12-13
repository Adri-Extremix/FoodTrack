export const SHOPPING_LIST_EVENT = "foodtrack:list-changed";

export interface ShoppingListEventDetail {
  uncheckedCount?: number;
  delta?: number;
}

const pendingDeletedItemIds = new Set<string>();
const pendingDeletedProductIds = new Set<string>();

export function markPendingListDelete(
  shoppingListItemId: string,
  productId?: string,
) {
  pendingDeletedItemIds.add(shoppingListItemId);
  if (productId) pendingDeletedProductIds.add(productId);
}

export function clearPendingListDelete(
  shoppingListItemId: string,
  productId?: string,
) {
  pendingDeletedItemIds.delete(shoppingListItemId);
  if (productId) pendingDeletedProductIds.delete(productId);
}

export function isListItemPendingDelete(shoppingListItemId: string): boolean {
  return pendingDeletedItemIds.has(shoppingListItemId);
}

export function isProductPendingDelete(productId: string): boolean {
  return pendingDeletedProductIds.has(productId);
}

export function notifyShoppingListChanged(
  detail?: number | ShoppingListEventDetail,
) {
  if (typeof window === "undefined") return;
  const payload: ShoppingListEventDetail =
    typeof detail === "number" ? { uncheckedCount: detail } : (detail ?? {});
  window.dispatchEvent(
    new CustomEvent<ShoppingListEventDetail>(SHOPPING_LIST_EVENT, {
      detail: payload,
    }),
  );
}
