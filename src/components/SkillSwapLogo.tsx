export function SkillSwapLogo({ className = "h-10 w-10" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient
          id="skillswap-bg-grad"
          x1="4"
          y1="4"
          x2="44"
          y2="44"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#4F46E5" />
          <stop offset="52%" stopColor="#7C3AED" />
          <stop offset="100%" stopColor="#EC4899" />
        </linearGradient>
        <linearGradient
          id="skillswap-accent-grad"
          x1="12"
          y1="14"
          x2="36"
          y2="34"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="100%" stopColor="#E0E7FF" />
        </linearGradient>
      </defs>

      {/* Rounded squircle badge */}
      <rect
        x="2"
        y="2"
        width="44"
        height="44"
        rx="14"
        fill="url(#skillswap-bg-grad)"
      />
      <rect
        x="2.75"
        y="2.75"
        width="42.5"
        height="42.5"
        rx="13.25"
        stroke="white"
        strokeOpacity="0.22"
        strokeWidth="1.5"
      />

      {/* Top exchange arc (Teach -> Learn) */}
      <path
        d="M13 21.5C13 15.977 17.477 11.5 23 11.5H31.5"
        stroke="url(#skillswap-accent-grad)"
        strokeWidth="3.2"
        strokeLinecap="round"
      />
      <path
        d="M28.5 8.5L32.5 11.5L28.5 14.5"
        stroke="#FFFFFF"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Bottom exchange arc (Learn -> Teach) */}
      <path
        d="M35 26.5C35 32.023 30.523 36.5 25 36.5H16.5"
        stroke="url(#skillswap-accent-grad)"
        strokeWidth="3.2"
        strokeLinecap="round"
      />
      <path
        d="M19.5 39.5L15.5 36.5L19.5 33.5"
        stroke="#FDE68A"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Center time-credit spark node */}
      <circle cx="24" cy="24" r="4.2" fill="#FDE68A" />
      <circle cx="24" cy="24" r="2" fill="#4F46E5" />
    </svg>
  );
}
