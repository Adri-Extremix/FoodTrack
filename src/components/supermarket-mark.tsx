import type { Supermarket } from "@/domain/types";
import { SUPERMARKET_META } from "./formatters";

interface SupermarketMarkProps {
  supermarket: Supermarket;
  variant?: "inline" | "heading";
  as?: "span" | "h2" | "h3";
  className?: string;
}

export function SupermarketMark({
  supermarket,
  variant = "inline",
  as: Tag = "span",
  className = "",
}: SupermarketMarkProps) {
  const meta = SUPERMARKET_META[supermarket];

  if (variant === "heading") {
    return (
      <Tag
        className={`inline-flex items-center gap-2 text-sm font-bold tracking-tight text-slate-900 ${className}`.trim()}
      >
        <span
          aria-hidden="true"
          className={`h-3.5 w-[3px] shrink-0 rounded-full ${meta.indicatorClass}`}
        />
        <span>{meta.label}</span>
      </Tag>
    );
  }

  return (
    <Tag
      className={`inline-flex items-center gap-1.5 py-0.5 text-[11px] font-semibold leading-tight text-slate-700 ${className}`.trim()}
    >
      <span
        aria-hidden="true"
        className={`h-1.5 w-1.5 shrink-0 rounded-full ${meta.indicatorClass}`}
      />
      <span>{meta.label}</span>
    </Tag>
  );
}
