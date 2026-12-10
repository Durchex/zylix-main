import { cn } from "@/lib/utils";

/**
 * The Zylix mark — the glowing cart with the Z bag (public/logo-mark.png).
 * Kept as a standalone export so compact surfaces can use it without the wordmark.
 */
export function LogoMark({ className }: { className?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- tiny static brand asset, no optimisation needed
    <img
      src="/logo-mark.png"
      alt=""
      width={80}
      height={80}
      aria-hidden="true"
      className={cn("shrink-0 rounded-xl bg-black object-cover", className)}
    />
  );
}

export function Logo({
  className,
  tone = "dark",
  showTagline = true,
}: {
  className?: string;
  tone?: "dark" | "light";
  /** Hidden on tight surfaces (mobile header, footer columns). */
  showTagline?: boolean;
}) {
  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <LogoMark className="h-9 w-9" />
      <span className="inline-flex flex-col leading-none">
        <span
          className={cn(
            "text-xl font-bold tracking-tight",
            tone === "dark" ? "text-ink-900 dark:text-white" : "text-white",
          )}
        >
          ZylixStore
        </span>
        {showTagline && (
          <span
            className={cn(
              "mt-0.5 text-[10px] font-medium tracking-tight",
              tone === "dark" ? "text-neutral-500 dark:text-neutral-400" : "text-white/70",
            )}
          >
            Electronics. Better Living.
          </span>
        )}
      </span>
    </span>
  );
}
