import type { SVGProps } from "react";

type P = SVGProps<SVGSVGElement> & { size?: number };
const I = ({ size = 20, children, ...p }: P & { children: React.ReactNode }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...p}>
    {children}
  </svg>
);

export const Play = ({ size = 18, ...p }: P) => (
  <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" {...p}><path d="M7 4.8v14.4a1 1 0 0 0 1.5.86l12-7.2a1 1 0 0 0 0-1.72l-12-7.2A1 1 0 0 0 7 4.8Z" fill="currentColor" /></svg>
);
export const Pause = ({ size = 18, ...p }: P) => (
  <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" {...p}><rect x="6" y="4.5" width="4" height="15" rx="1.2" fill="currentColor" /><rect x="14" y="4.5" width="4" height="15" rx="1.2" fill="currentColor" /></svg>
);
export const Prev = (p: P) => <I {...p}><path d="M6 5v14" /><path d="M19 5.5v13a.6.6 0 0 1-.9.5L9 12.5a.6.6 0 0 1 0-1L18.1 5a.6.6 0 0 1 .9.5Z" fill="currentColor" /></I>;
export const Next = (p: P) => <I {...p}><path d="M18 5v14" /><path d="M5 5.5v13a.6.6 0 0 0 .9.5L15 12.5a.6.6 0 0 0 0-1L5.9 5a.6.6 0 0 0-.9.5Z" fill="currentColor" /></I>;
export const Volume = (p: P) => <I {...p}><path d="M11 5 6 9H3v6h3l5 4V5Z" /><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13" /></I>;
export const Mute = (p: P) => <I {...p}><path d="M11 5 6 9H3v6h3l5 4V5Z" /><path d="m16 9 5 6M21 9l-5 6" /></I>;
export const Bag = (p: P) => <I {...p}><path d="M5 8h14l-1.2 11.1a2 2 0 0 1-2 1.9H8.2a2 2 0 0 1-2-1.9L5 8Z" /><path d="M9 8V6.5a3 3 0 0 1 6 0V8" /></I>;
export const Search = (p: P) => <I {...p}><circle cx="11" cy="11" r="6.5" /><path d="m20 20-4.2-4.2" /></I>;
export const Home = (p: P) => <I {...p}><path d="M4 10.5 12 4l8 6.5V20a1 1 0 0 1-1 1h-4.5v-6h-5v6H5a1 1 0 0 1-1-1v-9.5Z" /></I>;
export const Compass = (p: P) => <I {...p}><circle cx="12" cy="12" r="8.5" /><path d="m15.5 8.5-2 5-5 2 2-5 5-2Z" /></I>;
export const Library = (p: P) => <I {...p}><path d="M5 4v16M9.5 4v16" /><path d="m14 4.5 4.5 15.2" /></I>;
export const User = (p: P) => <I {...p}><circle cx="12" cy="8.5" r="3.8" /><path d="M4.5 20.5c1.2-3.8 4-5.5 7.5-5.5s6.3 1.7 7.5 5.5" /></I>;
export const Close = (p: P) => <I {...p}><path d="M6 6l12 12M18 6 6 18" /></I>;
export const Arrow = (p: P) => <I {...p}><path d="M5 12h14M13 6l6 6-6 6" /></I>;
export const Down = (p: P) => <I {...p}><path d="M12 4v12M6.5 10.5 12 16l5.5-5.5M5 20h14" /></I>;
export const Check = (p: P) => <I {...p}><path d="m5 12.5 4.5 4.5L19 7.5" /></I>;
export const Heart = ({ filled, ...p }: P & { filled?: boolean }) => <I {...p}><path d="M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.2a4.3 4.3 0 0 1 7.5 2.6C19.5 15.4 12 20 12 20Z" fill={filled ? "currentColor" : "none"} /></I>;
export const Lock = (p: P) => <I {...p}><rect x="5" y="10.5" width="14" height="10" rx="2" /><path d="M8.5 10.5V7.5a3.5 3.5 0 0 1 7 0v3" /></I>;
export const Bolt = (p: P) => <I {...p}><path d="M13 3 5 13.5h6L10 21l8-10.5h-6L13 3Z" /></I>;
export const Wave = (p: P) => <I {...p}><path d="M3 12h2M7 8v8M11 5v14M15 9v6M19 7v10M21 12h0" /></I>;
export const Phone = (p: P) => <I {...p}><rect x="7" y="3" width="10" height="18" rx="2.2" /><path d="M11 18h2" /></I>;
export const Card = (p: P) => <I {...p}><rect x="3" y="5.5" width="18" height="13" rx="2" /><path d="M3 10h18M7 15h3" /></I>;
export const Bank = (p: P) => <I {...p}><path d="M3 10 12 4l9 6M5 10v8M9.5 10v8M14.5 10v8M19 10v8M3 20h18" /></I>;
export const Grid = (p: P) => <I {...p}><rect x="4" y="4" width="7" height="7" rx="1.5" /><rect x="13" y="4" width="7" height="7" rx="1.5" /><rect x="4" y="13" width="7" height="7" rx="1.5" /><rect x="13" y="13" width="7" height="7" rx="1.5" /></I>;
export const Disc = (p: P) => <I {...p}><circle cx="12" cy="12" r="8.5" /><circle cx="12" cy="12" r="2.5" /></I>;
export const Upload = (p: P) => <I {...p}><path d="M12 16V4M6.5 9.5 12 4l5.5 5.5M5 20h14" /></I>;
export const Chart = (p: P) => <I {...p}><path d="M4 20V10M10 20V4M16 20v-7M21 20H3" /></I>;
export const Brush = (p: P) => <I {...p}><path d="M14.5 4.5 19.5 9.5 11 18l-5-5 8.5-8.5Z" /><path d="M6 13c-2 0-3 1.5-3 3.5V20h3.5C8.5 20 10 19 10 17" /></I>;
export const Verified = (p: P) => (
  <svg width={p.size ?? 16} height={p.size ?? 16} viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2.5 14.6 4l3-.2.9 2.9 2.4 1.8-1 2.8 1 2.8-2.4 1.8-.9 2.9-3-.2L12 21.5 9.4 20l-3 .2-.9-2.9-2.4-1.8 1-2.8-1-2.8 2.4-1.8.9-2.9 3 .2L12 2.5Z" /><path d="m8.5 12.2 2.4 2.4 4.6-4.9" stroke="#111" strokeWidth="1.8" fill="none" strokeLinecap="round" strokeLinejoin="round" /></svg>
);
export const Expand = (p: P) => <I {...p}><path d="m6 15 6-6 6 6" /></I>;
export const Collapse = (p: P) => <I {...p}><path d="m6 9 6 6 6-6" /></I>;
