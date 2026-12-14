interface MemberAvatarProps {
  memberId: string;
  name: string;
  color: string;
  size?: "sm" | "md" | "lg";
}

const SIZE_CLASSES = {
  sm: "h-6 w-6",
  md: "h-9 w-9",
  lg: "h-12 w-12",
};

const PORTRAIT_CONFIG: Record<
  string,
  { bg: string; skin: string; hair: string; shirt: string; glasses?: boolean }
> = {
  aarav: {
    bg: "#DBEAFE",
    skin: "#D99B72",
    hair: "#1E293B",
    shirt: "#2563EB",
    glasses: true,
  },
  priya: {
    bg: "#EDE9FE",
    skin: "#C6865C",
    hair: "#1F1638",
    shirt: "#7C3AED",
  },
  kabir: {
    bg: "#D1FAE5",
    skin: "#E2A77D",
    hair: "#0F172A",
    shirt: "#059669",
  },
  meera: {
    bg: "#FCE7F3",
    skin: "#D5956E",
    hair: "#31102F",
    shirt: "#DB2777",
    glasses: true,
  },
  vikram: {
    bg: "#FEF3C7",
    skin: "#BA7B52",
    hair: "#1C1917",
    shirt: "#D97706",
  },
};

export function MemberAvatar({
  memberId,
  name,
  color,
  size = "md",
}: MemberAvatarProps) {
  const cfg = PORTRAIT_CONFIG[memberId];
  const cls = SIZE_CLASSES[size];

  if (!cfg) {
    return (
      <span
        className={`${cls} inline-flex shrink-0 items-center justify-center rounded-full text-xs font-extrabold text-white shadow-xs`}
        style={{ backgroundColor: color }}
      >
        {name.charAt(0)}
      </span>
    );
  }

  return (
    <svg
      viewBox="0 0 48 48"
      className={`${cls} shrink-0 overflow-hidden rounded-full shadow-xs ring-2 ring-white dark:ring-slate-900`}
      aria-label={name}
    >
      <circle cx="24" cy="24" r="24" fill={cfg.bg} />
      {/* Shoulders / Shirt */}
      <path
        d="M8 46C10 36 16.5 32 24 32C31.5 32 38 36 40 46"
        fill={cfg.shirt}
      />
      {/* Neck */}
      <rect x="20.5" y="27" width="7" height="7" rx="3" fill={cfg.skin} />
      {/* Hair back for long hair */}
      {(memberId === "priya" || memberId === "meera") && (
        <path
          d="M12 22C12 13 17 9 24 9C31 9 36 13 36 22V31H12V22Z"
          fill={cfg.hair}
        />
      )}
      {/* Face */}
      <circle cx="24" cy="21.5" r="9.5" fill={cfg.skin} />
      {/* Hair top */}
      <path
        d="M14.5 19.5C15 13 19 10.5 24 10.5C29 10.5 33 13 33.5 19.5C31 16.5 27.5 15.5 24 15.5C20.5 15.5 17 16.5 14.5 19.5Z"
        fill={cfg.hair}
      />
      {/* Eyes */}
      <circle cx="20.5" cy="21.5" r="1.15" fill="#1E293B" />
      <circle cx="27.5" cy="21.5" r="1.15" fill="#1E293B" />
      {/* Glasses */}
      {cfg.glasses && (
        <g stroke="#1E293B" strokeWidth="1.2" fill="none">
          <rect x="17.5" y="19.2" width="5.5" height="4.4" rx="1.5" />
          <rect x="25" y="19.2" width="5.5" height="4.4" rx="1.5" />
          <path d="M23 21.2H25" />
        </g>
      )}
      {/* Warm smile */}
      <path
        d="M21.2 25.2C22 26.5 26 26.5 26.8 25.2"
        stroke="#7C2D12"
        strokeWidth="1.4"
        strokeLinecap="round"
        fill="none"
      />
    </svg>
  );
}
