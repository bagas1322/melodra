import React from "react";

interface IconProps {
  className?: string;
  size?: number;
  filled?: boolean;
}

const base = (size = 20, className = "") => ({
  width: size,
  height: size,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.8,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  className,
  "aria-hidden": true as const,
});

export const HomeIcon: React.FC<IconProps> = ({ size, className }) => (
  <svg {...base(size, className)}>
    <path d="M4 10.5 12 4l8 6.5V19a1.5 1.5 0 0 1-1.5 1.5h-4.5v-5.5h-4v5.5H5.5A1.5 1.5 0 0 1 4 19v-8.5Z" />
  </svg>
);

export const SearchIcon: React.FC<IconProps> = ({ size, className }) => (
  <svg {...base(size, className)}>
    <circle cx="11" cy="11" r="6.5" />
    <path d="m16 16 4 4" />
  </svg>
);

export const LibraryIcon: React.FC<IconProps> = ({ size, className }) => (
  <svg {...base(size, className)}>
    <path d="M5 5.5v13M9.5 5.5v13M14 6.5l4.5 12" />
  </svg>
);

export const ProfileIcon: React.FC<IconProps> = ({ size, className }) => (
  <svg {...base(size, className)}>
    <circle cx="12" cy="8.5" r="3.5" />
    <path d="M5.5 19.5c.8-3.2 3.3-5 6.5-5s5.7 1.8 6.5 5" />
  </svg>
);

export const PlayIcon: React.FC<IconProps> = ({ size = 20, className = "" }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
    <path d="M7.5 5.2v13.6a.7.7 0 0 0 1.07.59l10.8-6.8a.7.7 0 0 0 0-1.18L8.57 4.61a.7.7 0 0 0-1.07.59Z" />
  </svg>
);

export const PauseIcon: React.FC<IconProps> = ({ size = 20, className = "" }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
    <rect x="6.5" y="5" width="4" height="14" rx="1" />
    <rect x="13.5" y="5" width="4" height="14" rx="1" />
  </svg>
);

export const PrevIcon: React.FC<IconProps> = ({ size = 20, className = "" }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
    <rect x="5" y="5.5" width="2.4" height="13" rx="0.8" />
    <path d="M18.6 6.2v11.6a.65.65 0 0 1-1 .55L8.9 12.55a.65.65 0 0 1 0-1.1l8.7-5.8a.65.65 0 0 1 1 .55Z" />
  </svg>
);

export const NextIcon: React.FC<IconProps> = ({ size = 20, className = "" }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
    <rect x="16.6" y="5.5" width="2.4" height="13" rx="0.8" />
    <path d="M5.4 6.2v11.6a.65.65 0 0 0 1 .55l8.7-5.8a.65.65 0 0 0 0-1.1l-8.7-5.8a.65.65 0 0 0-1 .55Z" />
  </svg>
);

export const ShuffleIcon: React.FC<IconProps> = ({ size, className }) => (
  <svg {...base(size, className)}>
    <path d="M4 7h3.5l8 10H20M20 7h-4.5l-2.4 3M17 4.5l3 2.5-3 2.5M17 14.5l3 2.5-3 2.5M4 17h3.5l2.3-2.9" />
  </svg>
);

export const RepeatIcon: React.FC<IconProps> = ({ size, className }) => (
  <svg {...base(size, className)}>
    <path d="M17 4.5 20 7.5 17 10.5M4 11V9.5a2 2 0 0 1 2-2h14M7 19.5 4 16.5 7 13.5M20 13v1.5a2 2 0 0 1-2 2H4" />
  </svg>
);

export const HeartIcon: React.FC<IconProps> = ({ size, className, filled }) => (
  <svg
    {...base(size, className)}
    fill={filled ? "currentColor" : "none"}
  >
    <path d="M12 19.2S5 14.6 5 9.4A3.9 3.9 0 0 1 8.9 5.5c1.5 0 2.5.8 3.1 1.7.6-.9 1.6-1.7 3.1-1.7A3.9 3.9 0 0 1 19 9.4c0 5.2-7 9.8-7 9.8Z" />
  </svg>
);

export const QueueIcon: React.FC<IconProps> = ({ size, className }) => (
  <svg {...base(size, className)}>
    <path d="M4 7h12M4 12h12M4 17h8M19 14v6M16 17h6" />
  </svg>
);

export const MoreIcon: React.FC<IconProps> = ({ size = 20, className = "" }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
    <circle cx="5.5" cy="12" r="1.7" />
    <circle cx="12" cy="12" r="1.7" />
    <circle cx="18.5" cy="12" r="1.7" />
  </svg>
);

export const ChevronDownIcon: React.FC<IconProps> = ({ size, className }) => (
  <svg {...base(size, className)}>
    <path d="m6 9.5 6 6 6-6" />
  </svg>
);

export const ChevronLeftIcon: React.FC<IconProps> = ({ size, className }) => (
  <svg {...base(size, className)}>
    <path d="m14.5 6-6 6 6 6" />
  </svg>
);

export const ChevronRightIcon: React.FC<IconProps> = ({ size, className }) => (
  <svg {...base(size, className)}>
    <path d="m9.5 6 6 6-6 6" />
  </svg>
);

export const SettingsIcon: React.FC<IconProps> = ({ size, className }) => (
  <svg {...base(size, className)}>
    <circle cx="12" cy="12" r="3" />
    <path d="M12 3.8v2.1M12 18.1v2.1M3.8 12h2.1M18.1 12h2.1M6.2 6.2l1.5 1.5M16.3 16.3l1.5 1.5M17.8 6.2l-1.5 1.5M7.7 16.3l-1.5 1.5" />
  </svg>
);

export const PlusIcon: React.FC<IconProps> = ({ size, className }) => (
  <svg {...base(size, className)}>
    <path d="M12 5v14M5 12h14" />
  </svg>
);

export const CloseIcon: React.FC<IconProps> = ({ size, className }) => (
  <svg {...base(size, className)}>
    <path d="m6.5 6.5 11 11M17.5 6.5l-11 11" />
  </svg>
);

export const TrashIcon: React.FC<IconProps> = ({ size, className }) => (
  <svg {...base(size, className)}>
    <path d="M5 7h14M9.5 7V5h5v2M7.5 7l.8 12h7.4l.8-12" />
  </svg>
);

export const ShareIcon: React.FC<IconProps> = ({ size, className }) => (
  <svg {...base(size, className)}>
    <path d="M12 4v11M8 8l4-4 4 4M5 15v4a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-4" />
  </svg>
);

export const DownloadIcon: React.FC<IconProps> = ({ size, className }) => (
  <svg {...base(size, className)}>
    <path d="M12 4v11M8 11l4 4 4-4M5 18.5h14" />
  </svg>
);

export const SpeakerIcon: React.FC<IconProps> = ({ size, className }) => (
  <svg {...base(size, className)}>
    <path d="M5 9.5h3.5L13 5.5v13l-4.5-4H5v-5Z" />
    <path d="M16.5 9.2a4.2 4.2 0 0 1 0 5.6M19 6.8a7.4 7.4 0 0 1 0 10.4" />
  </svg>
);

export const BatteryIcon: React.FC<IconProps> = ({ size, className }) => (
  <svg {...base(size, className)}>
    <rect x="3.5" y="7.5" width="15" height="9" rx="1.5" />
    <path d="M20.5 10.5v3" />
  </svg>
);

export const ArrowUpIcon: React.FC<IconProps> = ({ size, className }) => (
  <svg {...base(size, className)}>
    <path d="m7 14 5-5 5 5" />
  </svg>
);

export const ArrowDownIcon: React.FC<IconProps> = ({ size, className }) => (
  <svg {...base(size, className)}>
    <path d="m7 10 5 5 5-5" />
  </svg>
);

export const CheckIcon: React.FC<IconProps> = ({ size, className }) => (
  <svg {...base(size, className)}>
    <path d="m5.5 12.5 4.2 4.2 8.8-9.2" />
  </svg>
);

export const DiscIcon: React.FC<IconProps> = ({ size, className }) => (
  <svg {...base(size, className)}>
    <circle cx="12" cy="12" r="8" />
    <circle cx="12" cy="12" r="2.2" />
  </svg>
);

export const MenuIcon: React.FC<IconProps> = ({ size, className }) => (
  <svg {...base(size, className)}>
    <path d="M4.5 7.5h15M4.5 12h15M4.5 16.5h10" />
  </svg>
);

export const TimerIcon: React.FC<IconProps> = ({ size, className }) => (
  <svg {...base(size, className)}>
    <circle cx="12" cy="13" r="7" />
    <path d="M12 9.5V13l2.2 1.8M9.5 3.5h5" />
  </svg>
);
