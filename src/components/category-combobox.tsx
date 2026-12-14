"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import type { CategoryOption } from "./formatters";

const RECENT_STORAGE_KEY = "foodtrack:recent-categories";
const MAX_RECENT = 5;

function normalizeSearch(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function readRecentIds(): number[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(RECENT_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is number => typeof item === "number")
      .slice(0, MAX_RECENT);
  } catch {
    return [];
  }
}

function recordRecentId(id: number) {
  if (typeof window === "undefined") return;
  try {
    const prev = readRecentIds().filter((existing) => existing !== id);
    window.localStorage.setItem(
      RECENT_STORAGE_KEY,
      JSON.stringify([id, ...prev].slice(0, MAX_RECENT)),
    );
  } catch {
    // Ignore storage quota / private mode errors
  }
}

interface FlatOption {
  id: number | null;
  label: string;
  group: string;
  count?: number;
  searchKey: string;
}

interface CategoryComboboxProps {
  categories: CategoryOption[];
  value: number | null;
  onChange: (categoryId: number | null) => void;
  placeholder: string;
  ariaLabel: string;
  allowAllOption?: boolean;
  allOptionLabel?: string;
  showCounts?: boolean;
  includeParentOption?: boolean;
  hideEmpty?: boolean;
  disabled?: boolean;
  error?: string | null;
  onRetryLoad?: () => void;
  triggerId?: string;
  className?: string;
}

export function CategoryCombobox({
  categories,
  value,
  onChange,
  placeholder,
  ariaLabel,
  allowAllOption = false,
  allOptionLabel = "Todas las categorías",
  showCounts = false,
  includeParentOption = false,
  hideEmpty = false,
  disabled = false,
  error = null,
  onRetryLoad,
  triggerId,
  className = "",
}: CategoryComboboxProps) {
  const [open, setOpen] = useState(false);
  const [openUpward, setOpenUpward] = useState(false);
  const [alignRight, setAlignRight] = useState(false);
  const [search, setSearch] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const [recentIds, setRecentIds] = useState<number[]>([]);

  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const optionRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const baseId = useId();
  const listboxId = `${baseId}-listbox`;

  useEffect(() => {
    if (!open) return;
    setRecentIds(readRecentIds());
    setSearch("");
    setActiveIndex(0);

    // Flip popover upward/right when near viewport edges or the fixed mobile bottom nav
    const rect = triggerRef.current?.getBoundingClientRect();
    if (rect) {
      const bottomNavOffset = window.innerWidth < 640 ? 76 : 0;
      const spaceBelow = window.innerHeight - bottomNavOffset - rect.bottom;
      setOpenUpward(spaceBelow < 300 && rect.top > 240);
      setAlignRight(
        rect.left + 256 > window.innerWidth - 16 && rect.right >= 256,
      );
    }

    // Avoid popping the mobile virtual keyboard over the listbox on coarse pointers
    const isCoarsePointer =
      typeof window !== "undefined" &&
      window.matchMedia?.("(pointer: coarse)").matches;
    if (!isCoarsePointer) {
      const frame = requestAnimationFrame(() => {
        inputRef.current?.focus();
      });
      return () => cancelAnimationFrame(frame);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    function handleOutside(event: PointerEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    }
    function handleEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        setOpen(false);
        requestAnimationFrame(() => {
          triggerRef.current?.focus();
        });
      }
    }
    document.addEventListener("pointerdown", handleOutside);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("pointerdown", handleOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [open]);

  const allOptions = useMemo<FlatOption[]>(() => {
    const byId = new Map<number, CategoryOption>();
    for (const cat of categories) byId.set(cat.id, cat);

    const childrenByParent = new Map<number, CategoryOption[]>();
    const topLevel: CategoryOption[] = [];

    for (const cat of categories) {
      if (cat.parentId !== null && byId.has(cat.parentId)) {
        const list = childrenByParent.get(cat.parentId) ?? [];
        list.push(cat);
        childrenByParent.set(cat.parentId, list);
      } else {
        topLevel.push(cat);
      }
    }

    const result: FlatOption[] = [];

    if (allowAllOption) {
      result.push({
        id: null,
        label: allOptionLabel,
        group: "",
        searchKey: normalizeSearch(allOptionLabel),
      });
    }

    for (const cat of topLevel) {
      const children = childrenByParent.get(cat.id);
      if (children && children.length > 0) {
        const visibleChildren = hideEmpty
          ? children.filter(
              (child) => child.productCount > 0 || child.id === value,
            )
          : children;
        const subtreeCount =
          cat.productCount +
          children.reduce((sum, child) => sum + child.productCount, 0);

        if (hideEmpty && subtreeCount === 0 && cat.id !== value && visibleChildren.length === 0) {
          continue;
        }

        if (includeParentOption) {
          result.push({
            id: cat.id,
            label: `Todo en ${cat.name}`,
            group: cat.name,
            count: showCounts ? subtreeCount : undefined,
            searchKey: normalizeSearch(`${cat.name} todo`),
          });
        }
        for (const child of visibleChildren) {
          result.push({
            id: child.id,
            label: child.name,
            group: cat.name,
            count: showCounts ? child.productCount : undefined,
            searchKey: normalizeSearch(`${cat.name} ${child.name}`),
          });
        }
      } else {
        if (hideEmpty && cat.productCount === 0 && cat.id !== value) {
          continue;
        }
        result.push({
          id: cat.id,
          label: cat.name,
          group: "Otras categorías",
          count: showCounts ? cat.productCount : undefined,
          searchKey: normalizeSearch(cat.name),
        });
      }
    }

    return result;
  }, [
    categories,
    allowAllOption,
    allOptionLabel,
    includeParentOption,
    showCounts,
    hideEmpty,
    value,
  ]);

  const filteredOptions = useMemo<FlatOption[]>(() => {
    const query = normalizeSearch(search);
    if (!query) {
      const recentIdSet = new Set<number>();
      const recentMatches: FlatOption[] = [];
      for (const recentId of recentIds) {
        const found = allOptions.find((opt) => opt.id === recentId);
        if (found) {
          recentIdSet.add(recentId);
          const recentLabel =
            found.group &&
            found.group !== "Otras categorías" &&
            !found.label.startsWith("Todo en ")
              ? `${found.group} · ${found.label}`
              : found.label;
          recentMatches.push({ ...found, label: recentLabel, group: "Recientes" });
        }
      }
      if (recentMatches.length === 0) return allOptions;

      // Deduplicate recent IDs from lower groups so aria-selected="true" is always unique
      const allItem = allOptions.filter((opt) => opt.id === null);
      const rest = allOptions.filter(
        (opt) => opt.id !== null && !recentIdSet.has(opt.id),
      );
      return [...allItem, ...recentMatches, ...rest];
    }

    const tokens = query.split(/\s+/).filter(Boolean);
    return allOptions.filter(
      (opt) =>
        opt.id !== null &&
        tokens.every((token) => opt.searchKey.includes(token)),
    );
  }, [allOptions, search, recentIds]);

  useEffect(() => {
    if (!open) return;
    optionRefs.current[activeIndex]?.scrollIntoView({ block: "nearest" });
  }, [activeIndex, open]);

  const selectedLabel = useMemo(() => {
    if (value === null) return placeholder;
    const exact = categories.find((cat) => cat.id === value);
    if (!exact) return placeholder;
    if (exact.parentId !== null) {
      const parent = categories.find((cat) => cat.id === exact.parentId);
      if (parent) {
        return `${parent.name} · ${exact.name}`;
      }
    }
    return exact.name;
  }, [categories, value, placeholder]);

  function closeAndRestoreFocus() {
    setOpen(false);
    requestAnimationFrame(() => {
      triggerRef.current?.focus();
    });
  }

  function selectOption(option: FlatOption) {
    if (option.id !== null) {
      recordRecentId(option.id);
    }
    setOpen(false);
    onChange(option.id);
    requestAnimationFrame(() => {
      if (triggerRef.current?.isConnected) {
        triggerRef.current.focus();
      }
    });
  }

  const groupedRender = useMemo(() => {
    const groups: Array<{
      group: string;
      items: Array<{ opt: FlatOption; flatIndex: number }>;
    }> = [];
    filteredOptions.forEach((opt, flatIndex) => {
      const last = groups[groups.length - 1];
      if (!last || last.group !== opt.group) {
        groups.push({ group: opt.group, items: [{ opt, flatIndex }] });
      } else {
        last.items.push({ opt, flatIndex });
      }
    });
    return groups;
  }, [filteredOptions]);

  const activeOptionId =
    open && filteredOptions[activeIndex]
      ? `${baseId}-opt-${activeIndex}`
      : undefined;

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <button
        id={triggerId}
        ref={triggerRef}
        type="button"
        aria-label={ariaLabel}
        aria-expanded={open}
        aria-controls={open ? listboxId : undefined}
        aria-haspopup="listbox"
        disabled={disabled}
        onClick={() => setOpen((v) => !v)}
        onKeyDown={(e) => {
          if (!open && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
            e.preventDefault();
            setOpen(true);
          }
        }}
        className="flex min-h-11 w-full cursor-pointer items-center justify-between gap-2 rounded-xl border border-line-strong bg-surface px-3 py-2 text-left text-xs font-medium text-ink transition hover:border-line-focus disabled:cursor-not-allowed disabled:opacity-50 sm:min-h-9"
      >
        <span className="truncate">{selectedLabel}</span>
        <svg
          aria-hidden="true"
          viewBox="0 0 16 16"
          fill="none"
          className={`h-3.5 w-3.5 shrink-0 text-ink-muted transition-transform ${
            open ? "rotate-180" : ""
          }`}
        >
          <path
            d="M4 6l4 4 4-4"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </button>

      {open && (
        <div
          className={`absolute z-50 max-w-[calc(100vw-2rem)] overflow-hidden rounded-xl border border-line bg-surface shadow-xs dark:border-line-strong ${
            alignRight
              ? "right-0 left-0 sm:left-auto sm:min-w-64"
              : "right-0 left-0 sm:right-auto sm:min-w-64"
          } ${openUpward ? "bottom-full mb-1.5" : "mt-1.5"}`}
        >
          <div className="border-b border-line-hairline p-2">
            <input
              ref={inputRef}
              type="search"
              role="combobox"
              aria-label="Filtrar categorías"
              aria-expanded="true"
              aria-controls={listboxId}
              aria-autocomplete="list"
              aria-activedescendant={activeOptionId}
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setActiveIndex(0);
              }}
              onKeyDown={(e) => {
                if (e.key === "Escape") {
                  e.preventDefault();
                  e.stopPropagation();
                  closeAndRestoreFocus();
                } else if (e.key === "Tab") {
                  // Synchronously return focus to trigger so browser Tab proceeds cleanly
                  triggerRef.current?.focus();
                  setOpen(false);
                } else if (e.key === "ArrowDown") {
                  e.preventDefault();
                  setActiveIndex((prev) =>
                    filteredOptions.length === 0
                      ? 0
                      : Math.min(prev + 1, filteredOptions.length - 1),
                  );
                } else if (e.key === "ArrowUp") {
                  e.preventDefault();
                  setActiveIndex((prev) => Math.max(prev - 1, 0));
                } else if (e.key === "Enter") {
                  e.preventDefault();
                  const chosen = filteredOptions[activeIndex];
                  if (chosen) selectOption(chosen);
                }
              }}
              placeholder="Buscar categoría..."
              className="min-h-10 w-full rounded-lg border border-line bg-surface-recessed px-2.5 py-1.5 text-xs text-ink placeholder:text-ink-muted focus:border-line-focus focus:bg-surface dark:focus:bg-surface-recessed sm:min-h-8"
            />
          </div>

          {error ? (
            <div className="flex items-center justify-between gap-2 p-3 text-xs text-amber-900 dark:text-amber-200">
              <span>{error}</span>
              {onRetryLoad && (
                <button
                  type="button"
                  onClick={onRetryLoad}
                  className="shrink-0 cursor-pointer font-semibold underline underline-offset-2"
                >
                  Reintentar
                </button>
              )}
            </div>
          ) : (
            <div
              id={listboxId}
              role="listbox"
              aria-label={ariaLabel}
              className="max-h-64 overflow-y-auto p-1"
            >
              {groupedRender.length === 0 ? (
                <p className="px-2.5 py-4 text-center text-xs text-ink-muted">
                  Sin categorías que coincidan.
                </p>
              ) : (
                groupedRender.map(({ group, items }) => (
                  <div key={group || "__root"} className="mb-1 last:mb-0">
                    {group && (
                      <div className="px-2.5 py-1 text-[11px] font-semibold text-ink-muted">
                        {group}
                      </div>
                    )}
                    {items.map(({ opt, flatIndex }) => {
                      const isSelected = opt.id === value;
                      const isActive = flatIndex === activeIndex;
                      return (
                        <button
                          key={`${group}-${opt.id ?? "all"}`}
                          ref={(el) => {
                            optionRefs.current[flatIndex] = el;
                          }}
                          id={`${baseId}-opt-${flatIndex}`}
                          type="button"
                          role="option"
                          tabIndex={-1}
                          aria-selected={isSelected}
                          onMouseEnter={() => setActiveIndex(flatIndex)}
                          onClick={() => selectOption(opt)}
                          className={`flex min-h-10 w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs transition sm:min-h-8 ${
                            isSelected
                              ? "bg-accent-soft font-semibold text-accent-deep"
                              : isActive
                                ? "bg-surface-hover text-ink"
                                : "text-ink-secondary hover:bg-surface-hover/70"
                          }`}
                        >
                          <span className="truncate">{opt.label}</span>
                          {opt.count !== undefined && (
                            <span className="shrink-0 tabular-nums text-[11px] text-ink-muted">
                              {opt.count}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
