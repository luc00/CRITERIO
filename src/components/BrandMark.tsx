interface BrandMarkProps {
  className?: string;
}

export function BrandMark({ className = 'w-5 h-5' }: BrandMarkProps) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M16 3L28 16L16 29L4 16L16 3Z"
        stroke="currentColor"
        strokeWidth="1.35"
      />
      <path
        d="M16 8.5L23.5 16L16 23.5L8.5 16L16 8.5Z"
        stroke="currentColor"
        strokeWidth="1.15"
        strokeOpacity="0.65"
      />
      <circle cx="16" cy="16" r="1.75" fill="currentColor" />
    </svg>
  );
}
