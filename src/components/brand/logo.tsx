import { cn } from "@/lib/utils";

/** WaveForm mark: a play button sliced into waveform bars — sound becoming video. */
export function LogoMark({ className, size = 30 }: { className?: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 30 30" className={cn("shrink-0", className)} aria-hidden>
      <defs>
        <linearGradient id="wf-sheen" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity=".18" />
          <stop offset=".5" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
      </defs>
      <rect width="30" height="30" rx="8.5" fill="#FF4F1A" />
      <rect width="30" height="30" rx="8.5" fill="url(#wf-sheen)" />
      <path fill="#fff" transform="translate(9.6 6.882)" d="M0 1.518C0 .473.985-.192 1.9.05v16.135c-.915.242-1.9-.422-1.9-1.467zM5.1 1.944v12.347L3.2 15.463V.773zM8.3 3.918v8.398L6.4 13.488V2.747zM13 6.818c1 .6 1 2 0 2.6l-3.4 2.096V4.72z" />
    </svg>
  );
}

export function Logo({ className, size = 28 }: { className?: string; size?: number }) {
  return (
    <span className={cn("inline-flex items-center gap-2 text-foreground", className)} aria-label="WaveForm">
      <LogoMark size={size} />
      <span className="text-[20px] leading-none tracking-[-0.04em]" style={{ fontSize: size * 0.72 }}>
        <span className="font-bold">wave</span>
        <span className="font-normal">form</span>
      </span>
    </span>
  );
}
