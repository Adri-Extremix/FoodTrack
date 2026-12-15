"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { FoodTrackLogo } from "./foodtrack-logo";
import { ThemeToggle } from "./theme-toggle";
import {
  createInitialMobileNavScrollState,
  nextMobileNavScrollState,
} from "./nav-scroll";
import {
  isListItemPendingDelete,
  SHOPPING_LIST_EVENT,
  type ShoppingListEventDetail,
} from "./list-sync";

export const LAST_COMPARATOR_URL_KEY = "foodtrack:last-comparador-url";

function ListCheckIcon({ className = "h-4 w-4 shrink-0" }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <path d="M9 6h11" />
      <path d="M9 12h11" />
      <path d="M9 18h11" />
      <path d="m3.5 6.2 1.2 1.2 2.3-2.4" />
      <path d="m3.5 12.2 1.2 1.2 2.3-2.4" />
      <path d="m3.5 18.2 1.2 1.2 2.3-2.4" />
    </svg>
  );
}

function ProductsBagIcon({
  className = "h-4 w-4 shrink-0",
}: {
  className?: string;
}) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <path d="M6 8h12l-1 12H7L6 8Z" />
      <path d="M9 8V6a3 3 0 0 1 6 0v2" />
    </svg>
  );
}

function SettingsGearIcon({ className = "h-4 w-4 shrink-0" }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.08a1.65 1.65 0 0 0 .92-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 .92 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.08a1.65 1.65 0 0 0 1.51.92H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51.92Z" />
    </svg>
  );
}

type NavIconId = "list" | "products";

function NavItemIcon({
  icon,
  className,
}: {
  icon: NavIconId;
  className?: string;
}) {
  if (icon === "list") return <ListCheckIcon className={className} />;
  return <ProductsBagIcon className={className} />;
}

const NAV_ITEMS: Array<{
  href: string;
  label: string;
  icon: NavIconId;
}> = [
  { href: "/", label: "Lista", icon: "list" },
  { href: "/comparador", label: "Productos", icon: "products" },
];

export function NavBar() {
  const pathname = usePathname();
  const [listCount, setListCount] = useState<number>(0);
  const [savedComparatorHref, setSavedComparatorHref] = useState("/comparador");
  const [hiddenOnPathname, setHiddenOnPathname] = useState<string | null>(null);
  const fetchedOnceRef = useRef(false);
  const scrollStateRef = useRef(createInitialMobileNavScrollState(0));
  const mobileNavHidden = hiddenOnPathname === pathname;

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

  useEffect(() => {
    if (pathname === "/pin" || typeof window === "undefined") return;

    scrollStateRef.current = createInitialMobileNavScrollState(window.scrollY);

    let rafId: number | null = null;
    const handleScroll = () => {
      if (rafId !== null) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = null;
        const maxScrollY = Math.max(
          0,
          document.documentElement.scrollHeight - window.innerHeight,
        );
        const prevHidden = scrollStateRef.current.hidden;
        const nextState = nextMobileNavScrollState(
          scrollStateRef.current,
          window.scrollY,
          maxScrollY,
        );
        scrollStateRef.current = nextState;
        if (nextState.hidden !== prevHidden) {
          setHiddenOnPathname(nextState.hidden ? pathname : null);
        }
      });
    };

    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", handleScroll);
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
      }
    };
  }, [pathname]);

  if (pathname === "/pin") {
    return null;
  }

  const isGestionActive = pathname.startsWith("/gestion");

  return (
    <header className="border-b border-line bg-surface sm:sticky sm:top-0 sm:z-30">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3">
        <Link
          href="/"
          className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-accent px-3 py-1.5 text-base font-bold tracking-tight text-white transition hover:bg-accent-hover"
        >
          <FoodTrackLogo className="h-[22px] w-[22px] shrink-0" />
          <span>FoodTrack</span>
        </Link>

        <div className="flex items-center gap-2 sm:gap-3">
          <nav
            aria-label="Navegación principal"
            onFocus={() => setHiddenOnPathname(null)}
            className={`fixed inset-x-0 bottom-0 z-40 grid grid-cols-2 gap-1.5 border-t border-line bg-surface px-3 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] shadow-[0_-1px_3px_rgba(0,0,0,0.05)] transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none dark:shadow-[0_-1px_3px_rgba(0,0,0,0.35)] sm:static sm:z-auto sm:flex sm:translate-y-0 sm:pointer-events-auto sm:items-center sm:gap-1 sm:border-0 sm:bg-transparent sm:p-0 sm:shadow-none sm:transition-none dark:sm:bg-transparent dark:sm:shadow-none ${
              mobileNavHidden
                ? "translate-y-[calc(100%+1px)] pointer-events-none"
                : "translate-y-0"
            }`}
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

              const badgeTone = active
                ? "bg-control-primary-badge text-control-primary-ink"
                : "bg-accent-soft text-accent-deep";

              return (
                <Link
                  key={item.href}
                  href={linkHref}
                  aria-current={active ? "page" : undefined}
                  className={`flex min-h-[50px] flex-col items-center justify-center gap-0.5 rounded-xl px-3 py-1.5 text-[11px] font-semibold leading-tight transition sm:min-h-0 sm:flex-row sm:gap-1.5 sm:rounded-lg sm:py-1.5 sm:text-sm sm:font-medium ${
                    active
                      ? "bg-control-primary text-control-primary-ink"
                      : "text-ink-secondary hover:bg-surface-hover hover:text-ink"
                  }`}
                >
                  <span className="relative inline-flex items-center justify-center">
                    <NavItemIcon
                      icon={item.icon}
                      className="h-[18px] w-[18px] shrink-0 sm:h-4 sm:w-4"
                    />
                    {item.href === "/" && listCount > 0 && (
                      <span
                        aria-label={`${listCount} pendientes`}
                        className={`absolute -top-1.5 -right-3 inline-flex min-w-4 items-center justify-center rounded-full px-1 py-0.5 text-[10px] font-semibold tabular-nums leading-none sm:hidden ${badgeTone}`}
                      >
                        {listCount}
                      </span>
                    )}
                  </span>
                  <span>{item.label}</span>
                  {item.href === "/" && listCount > 0 && (
                    <span
                      aria-label={`${listCount} pendientes`}
                      className={`hidden min-w-5 items-center justify-center rounded-full px-1.5 py-0.5 text-[11px] font-semibold tabular-nums leading-none sm:inline-flex ${badgeTone}`}
                    >
                      {listCount}
                    </span>
                  )}
                </Link>
              );
            })}
          </nav>

          <Link
            href="/gestion"
            aria-label="Gestión"
            title="Gestión"
            aria-current={isGestionActive ? "page" : undefined}
            className={`inline-flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-xl border transition sm:h-[34px] sm:w-[34px] ${
              isGestionActive
                ? "border-control-primary bg-control-primary text-control-primary-ink"
                : "border-line bg-surface-muted text-ink-muted hover:text-ink"
            }`}
          >
            <SettingsGearIcon className="h-[18px] w-[18px] sm:h-4 sm:w-4" />
          </Link>

          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}
