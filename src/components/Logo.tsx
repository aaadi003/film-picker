/** Original mark: a play triangle held inside a selection reticle. */
export function LogoMark({ size = 34 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true">
      <rect width="40" height="40" rx="8" fill="var(--color-accent)" />
      <path d="M9 15V11a2 2 0 0 1 2-2h4M25 9h4a2 2 0 0 1 2 2v4M31 25v4a2 2 0 0 1-2 2h-4M15 31h-4a2 2 0 0 1-2-2v-4" fill="none" stroke="#141414" strokeWidth="2.4" strokeLinecap="round" />
      <path d="M16.5 14.8v10.4a1 1 0 0 0 1.5.86l8.6-5.2a1 1 0 0 0 0-1.72l-8.6-5.2a1 1 0 0 0-1.5.86Z" fill="#141414" />
    </svg>
  );
}

export function Logo() {
  return (
    <span className="flex items-center gap-2.5">
      <LogoMark />
      <span className="wordmark text-[1.4rem] font-extrabold tracking-[-0.055em]">Film<span className="text-accent">Picker</span></span>
    </span>
  );
}
