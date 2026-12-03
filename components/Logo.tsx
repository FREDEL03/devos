// Same artwork as app/icon.svg (the browser tab icon); keep them in sync.
export default function Logo({ className = "h-9 w-9" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} role="img" aria-label="DevOS logo">
      <defs>
        <linearGradient id="devos-logo-g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#8b5cf6" />
          <stop offset="1" stopColor="#5b21b6" />
        </linearGradient>
      </defs>
      <rect width="32" height="32" rx="8" fill="url(#devos-logo-g)" />
      <path d="M9.5 10.5 16 16l-6.5 5.5" fill="none" stroke="#fff" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="17.5" y="20" width="6.5" height="2.8" rx="1.4" fill="#fff" />
    </svg>
  );
}
