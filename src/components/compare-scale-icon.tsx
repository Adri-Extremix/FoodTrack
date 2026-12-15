interface CompareScaleIconProps {
  className?: string;
}

export function CompareScaleIcon({
  className = "h-3.5 w-3.5 shrink-0",
}: CompareScaleIconProps) {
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
      <path d="M12 3v18" />
      <path d="M7 21h10" />
      <path d="M4 7h16" />
      <path d="M6 7 3 13a3 3 0 0 0 6 0L6 7Z" />
      <path d="M18 7l-3 6a3 3 0 0 0 6 0l-3-6Z" />
    </svg>
  );
}
