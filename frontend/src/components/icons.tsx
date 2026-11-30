/** Small inline icon set used by the shell and action buttons. */

export type IconName =
  | "overview"
  | "discovery"
  | "devices"
  | "analytics"
  | "security"
  | "diagnostics"
  | "reports"
  | "topology"
  | "settings"
  | "menu"
  | "close"
  | "refresh"
  | "search"
  | "chevron"
  | "pulse"
  | "warning"
  | "info"
  | "inbox"
  | "check"
  | "sun"
  | "moon";

const PATHS: Record<IconName, string> = {
  overview:
    "M4 13h6V4H4v9Zm0 7h6v-5H4v5Zm10 0h6v-9h-6v9Zm0-16v5h6V4h-6Z",
  discovery:
    "M21 12a9 9 0 1 1-9-9m4.5 9a4.5 4.5 0 1 1-4.5-4.5M12 12l7-7m-7 7h.01",
  devices:
    "M9 20h6m-3-4v4M6 4h12a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z",
  analytics: "M4 4v15a1 1 0 0 0 1 1h15M7 14l4-4 4 2 5-6",
  security:
    "M12 3 5 6v5c0 4.4 2.9 8.2 7 9.5 4.1-1.3 7-5.1 7-9.5V6l-7-3Zm-2.5 8.5 2 2 3.5-4",
  diagnostics:
    "M20 11a9 9 0 1 0-9 9m6-3 4 4m-3.25-5.25a2.75 2.75 0 1 1-5.5 0 2.75 2.75 0 0 1 5.5 0ZM7 11h2l1-3 1 2",
  reports:
    "M7 3h7l4 4v14H7V3Zm7 0v5h4M10 12h5m-5 4h5m-5-8h2",
  topology:
    "M12 3a3 3 0 1 1 0 6 3 3 0 0 1 0-6ZM5 15a3 3 0 1 1 0 6 3 3 0 0 1 0-6Zm14 0a3 3 0 1 1 0 6 3 3 0 0 1 0-6Zm-7-6v3m0 0H5v3m7-3h7v3",
  settings:
    "M12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7Zm8 3.5-2.2-.6a6 6 0 0 0-.6-1.5l1.2-2-1.8-1.8-2 1.2a6 6 0 0 0-1.5-.6L12.5 4h-1l-.6 2.2a6 6 0 0 0-1.5.6l-2-1.2-1.8 1.8 1.2 2a6 6 0 0 0-.6 1.5L4 11v1l2.2.6a6 6 0 0 0 .6 1.5l-1.2 2 1.8 1.8 2-1.2a6 6 0 0 0 1.5.6l.6 2.2h1l.6-2.2a6 6 0 0 0 1.5-.6l2 1.2 1.8-1.8-1.2-2a6 6 0 0 0 .6-1.5L20 12v-1Z",
  menu: "M4 7h16M4 12h16M4 17h16",
  close: "M6 6l12 12M18 6 6 18",
  refresh:
    "M20 11a8 8 0 1 0-2.3 6.7M20 4v7h-7",
  chevron: "m9 6 6 6-6 6",
  search: "M16 16l4 4m-2.5-9a6.5 6.5 0 1 1-13 0 6.5 6.5 0 0 1 13 0Z",
  pulse: "M3 12h4l2-6 4 12 2-6h6",
  warning:
    "M12 3 2.5 20h19L12 3Zm0 6v5m0 3h.01",
  info: "M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18Zm0 8v5m0-8h.01",
  inbox: "M4 13l2.4-6.6A2 2 0 0 1 8.3 5h7.4a2 2 0 0 1 1.9 1.4L20 13m-16 0v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4h-5l-1 2h-4l-1-2H4Z",
  check: "m5 12 4 4L19 6",
  sun: "M12 3V2m0 20v-1M3 12H2m20 0h-1M5.6 5.6l.7.7m11.4 11.4.7.7m0-12.8-.7.7M6.3 17.7l-.7.7M17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0Z",
  moon: "M20.8 15.4A9 9 0 0 1 8.6 3.2a9 9 0 1 0 12.2 12.2Z",
};

export function Icon({
  name,
  className = "h-5 w-5",
  strokeWidth = 1.75,
}: {
  name: IconName;
  className?: string;
  strokeWidth?: number;
}) {
  return (
    <svg
      aria-hidden="true"
      className={className}
      fill="none"
      viewBox="0 0 24 24"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={PATHS[name]} />
    </svg>
  );
}
