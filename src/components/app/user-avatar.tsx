import { cn } from "@/lib/utils";

/** The account photo, or the person's initials when they haven't added one. */
export function UserAvatar({ src, name, size = 36, className }: { src?: string; name?: string; size?: number; className?: string }) {
  const initials = (name || "?").trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase() ?? "").join("") || "?";
  if (src) return <img src={src} alt="" width={size} height={size} className={cn("shrink-0 rounded-full object-cover", className)} style={{ width: size, height: size }} />; // eslint-disable-line @next/next/no-img-element
  return (
    <span aria-hidden className={cn("grid shrink-0 place-items-center rounded-full bg-muted font-medium text-muted-foreground", className)} style={{ width: size, height: size, fontSize: Math.round(size * 0.38) }}>
      {initials}
    </span>
  );
}
