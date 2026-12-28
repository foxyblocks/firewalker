/** Firewalker’s two navigation glyphs. Generic action icons come from lucide-react. */
export type IconName = "remote" | "boots";

export function Icon({ name, size = 18 }: { name: IconName; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      {name === "remote" && <><rect x="6" y="2" width="12" height="20" rx="3" /><circle cx="12" cy="8" r="2" /><path d="M10 15h4m-4 3h4" /></>}
      {name === "boots" && <><path d="M4 3h7v8c0 1.4.8 2.7 2.1 3.2l5.8 2.3a3 3 0 0 1 1.9 2.8V21H3V9a12 12 0 0 1 1-6Z" /><path d="M3 18.5h17.6M8 7h3m-3 3h3m0 4 2-2" /></>}
    </svg>
  );
}
