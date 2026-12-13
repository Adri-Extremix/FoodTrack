"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { FoodTrackLogo } from "./foodtrack-logo";
import {
  isListItemPendingDelete,
  SHOPPING_LIST_EVENT,
  type ShoppingListEventDetail,
} from "./list-sync";

export const LAST_COMPARATOR_URL_KEY = "foodtrack:last-comparador-url";

const NAV_ITEMS = [
  { href: "/", label: "Lista" },
  { href: "/comparador", label: "Comparador" },
  { href: "/gestion", label: "Gestión" },
];

export function NavBar() {
  const pathname = usePathname();
  const [listCount, setListCount] = useState<number>(0);
  const [savedComparatorHref, setSavedComparatorHref] = useState("/comparador");
  const fetchedOnceRef = useRef(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const saved = window.sessionStorage.getItem(LAST_COMPARATOR_URL_KEY);
      if (saved && saved.startsWith("/comparador")) {
        setSavedComparatorHref(saved);
      }
    } catch {
      // Ignore sessionStorage errors
    }
  }, [pathname]);

  const fetchListCount = useCallback(async () => {
    try {
      const res = await fetch("/api/shopping-list");
      if (!res.ok) return;
      const data = (await res.json()) as {
        items?: Array<{ id: string; checked: boolean }>;
      };
      const pending = (data.items ?? []).filter(
        (item) => !item.checked && !isListItemPendingDelete(item.id),
      ).length;
      setListCount(pending);
    } catch {
      // Non-blocking ambient count; ignore offline/unauthenticated errors
    }
  }, []);

  useEffect(() => {
    if (pathname === "/pin") return;

    // Avoid duplicating ShoppingListView's own fetch when landing directly on /
    if (!fetchedOnceRef.current && pathname !== "/") {
      fetchedOnceRef.current = true;
      void fetchListCount();
    } else if (pathname === "/") {
      fetchedOnceRef.current = true;
    }

    const onListChanged = (event: Event) => {
      const custom = event as CustomEvent<ShoppingListEventDetail>;
      if (typeof custom.detail?.uncheckedCount === "number") {
        setListCount(custom.detail.uncheckedCount);
      } else if (typeof custom.detail?.delta === "number") {
        setListCount((prev) => Math.max(0, prev + (custom.detail?.delta ?? 0)));
      } else {
        void fetchListCount();
      }
    };

    const onVisibility = () => {
      if (document.visibilityState === "visible" && pathname !== "/") {
        void fetchListCount();
      }
    };

    window.addEventListener(SHOPPING_LIST_EVENT, onListChanged);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener(SHOPPING_LIST_EVENT, onListChanged);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [pathname, fetchListCount]);

  if (pathname === "/pin") {
    return null;
  }

  return (
    <header className="border-b border-slate-200 bg-white sm:sticky sm:top-0 sm:z-30">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-3">
        <Link
          href="/"
          className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-accent px-3 py-1.5 text-base font-bold tracking-tight text-white transition hover:bg-accent-deep"
        >
          <FoodTrackLogo className="h-[22px] w-[22px] shrink-0" />
          <span>FoodTrack</span>
        </Link>

        <nav
          aria-label="Navegación principal"
          className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-3 gap-1.5 border-t border-slate-200 bg-white px-3 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] shadow-[0_-1px_2px_rgba(0,0,0,0.04)] sm:static sm:z-auto sm:flex sm:items-center sm:gap-1 sm:border-0 sm:bg-transparent sm:p-0 sm:shadow-none"
        >
          {NAV_ITEMS.map((item) => {
            const active =
              item.href === "/"
                ? pathname === "/"
                : pathname.startsWith(item.href);

            // Preserve last Comparator query when returning from another tab; clicking active resets to clean /comparador
            const linkHref =
              item.href === "/comparador" && !active
                ? savedComparatorHref
                : item.href;

            return (
              <Link
                key={item.href}
                href={linkHref}
                aria-current={active ? "page" : undefined}
                className={`flex min-h-11 items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition sm:min-h-0 sm:rounded-lg sm:py-1.5 sm:text-sm sm:font-medium ${
                  active
                    ? "bg-slate-900 text-white"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                }`}
              >
                <span>{item.label}</span>
                {item.href === "/" && listCount > 0 && (
                  <span
                    aria-label={`${listCount} pendientes`}
                    className={`inline-flex min-w-5 items-center justify-center rounded-full px-1.5 py-0.5 text-[11px] font-semibold tabular-nums leading-none ${
                      active
                        ? "bg-white/20 text-white"
                        : "bg-accent-soft text-accent-deep"
                    }`}
                  >
                    {listCount}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
