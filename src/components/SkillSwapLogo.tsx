export function SkillSwapLogo({
  className = "h-10 w-10",
}: {
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient
          id="ss-outer"
          x1="6"
          y1="4"
          x2="58"
          y2="60"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#4338CA" />
          <stop offset="48%" stopColor="#7C3AED" />
          <stop offset="100%" stopColor="#EC4899" />
        </linearGradient>
        <linearGradient
          id="ss-shine"
          x1="12"
          y1="6"
          x2="48"
          y2="40"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.35" />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
        </linearGradient>
        <linearGradient
          id="ss-coin"
          x1="24"
          y1="24"
          x2="40"
          y2="40"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#FDE68A" />
          <stop offset="100%" stopColor="#F59E0B" />
        </linearGradient>
      </defs>

      {/* Deep squircle base */}
      <rect x="4" y="4" width="56" height="56" rx="18" fill="url(#ss-outer)" />
      {/* Specular top glass highlight */}
      <rect
        x="5"
        y="5"
        width="54"
        height="54"
        rx="17"
        fill="url(#ss-shine)"
        stroke="white"
        strokeOpacity="0.28"
        strokeWidth="1.5"
      />

      {/* Orbital exchange ring */}
      <circle
        cx="32"
        cy="32"
        r="19"
        stroke="white"
        strokeOpacity="0.2"
        strokeWidth="1.5"
        strokeDasharray="4 4"
      />

      {/* Upper Teach arc */}
      <path
        d="M17 28C17 19.716 23.716 13 32 13C37.6 13 42.48 16.07 45.05 20.62"
        stroke="#FFFFFF"
        strokeWidth="3.8"
        strokeLinecap="round"
      />
      <path
        d="M46.5 14.5L45.9 21.8L38.8 19.6"
        stroke="#FFFFFF"
        strokeWidth="3.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Lower Learn arc */}
      <path
        d="M47 36C47 44.284 40.284 51 32 51C26.4 51 21.52 47.93 18.95 43.38"
        stroke="#FDE68A"
        strokeWidth="3.8"
        strokeLinecap="round"
      />
      <path
        d="M17.5 49.5L18.1 42.2L25.2 44.4"
        stroke="#FDE68A"
        strokeWidth="3.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Central Time-Credit Spark Coin */}
      <circle cx="32" cy="32" r="8.5" fill="url(#ss-coin)" />
      <circle
        cx="32"
        cy="32"
        r="6"
        stroke="#FFFFFF"
        strokeOpacity="0.65"
        strokeWidth="1.2"
      />
      <path
        d="M32 28.5V32L34.5 33.8"
        stroke="#4338CA"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
