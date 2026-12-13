import type { SVGProps } from "react";

const LENS_AND_YOGURT_PATH =
  "M13.2 2.3A10.9 10.9 0 1 1 13.2 24.1A10.9 10.9 0 1 1 13.2 2.3Z " +
  "M8.9 11.1L10.55 11.1L9.22 7.95A0.85 0.85 0 0 1 10.78 7.3L12.15 11.1L17.9 11.1A0.68 0.68 0 0 1 17.9 12.46L8.9 12.46A0.68 0.68 0 0 1 8.9 11.1Z " +
  "M9.15 13.35L17.65 13.35L16.72 18.65Q16.56 19.85 15.36 19.85L11.44 19.85Q10.24 19.85 10.08 18.65Z";

export function FoodTrackLogo({
  className = "h-7 w-7",
  "aria-label": ariaLabel,
  ...props
}: SVGProps<SVGSVGElement>) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 32 32"
      fill="none"
      role={ariaLabel ? "img" : undefined}
      aria-label={ariaLabel}
      aria-hidden={ariaLabel ? undefined : true}
      className={className}
      {...props}
    >
      <line
        x1="20.6"
        y1="20.6"
        x2="28.0"
        y2="28.0"
        stroke="currentColor"
        strokeWidth="3.8"
        strokeLinecap="round"
      />
      <path
        fill="currentColor"
        fillRule="evenodd"
        clipRule="evenodd"
        d={LENS_AND_YOGURT_PATH}
      />
    </svg>
  );
}

interface FoodTrackLogoBadgeProps {
  className?: string;
  iconClassName?: string;
  "aria-label"?: string;
}

export function FoodTrackLogoBadge({
  className = "h-7 w-7 rounded-lg",
  iconClassName = "h-5 w-5",
  "aria-label": ariaLabel,
}: FoodTrackLogoBadgeProps) {
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center bg-accent text-white ${className}`}
    >
      <FoodTrackLogo className={iconClassName} aria-label={ariaLabel} />
    </span>
  );
}
