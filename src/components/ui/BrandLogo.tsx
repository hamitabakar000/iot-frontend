export function BrandLogo({ className = "h-8 w-8" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect width="32" height="32" rx="8" fill="#1D4ED8" />
      <path
        d="M16 6.5L23.5 9.6V15.4C23.5 20.1 20.3 23.9 16 25.5C11.7 23.9 8.5 20.1 8.5 15.4V9.6L16 6.5Z"
        stroke="#FFFFFF"
        strokeWidth="1.75"
        strokeLinejoin="round"
      />
      <circle cx="16" cy="14.75" r="2.2" fill="#FFFFFF" />
      <path d="M16 17V20.2" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}
