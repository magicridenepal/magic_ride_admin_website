import Image from "next/image";
import logo from "@/public/magic-ride-logo.png";

/*
 * Magic Ride loading indicator: the brand mark on a white tile with a spinning arc around it.
 * No "use client" and no imports from client files, so it works in Server Components
 * (loading.tsx, Suspense fallbacks) as well as Client Components.
 */

const join = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");

/** Inline spinner. `size` is the outer diameter in px (min 14). */
export function LogoSpinner({ size = 40, className, label = "Loading" }: { size?: number; className?: string; label?: string }) {
  const s = Math.max(14, size);
  const stroke = s < 24 ? 2 : s < 48 ? 2.5 : 3;
  const tiny = s < 18; // too small for the logo to read: show the arc only
  return (
    <span
      role="status"
      aria-label={label}
      className={join("relative inline-flex shrink-0 items-center justify-center", className)}
      style={{ width: s, height: s }}
    >
      {/* track + spinning arc */}
      <span className="absolute inset-0 rounded-full border-current opacity-20" style={{ borderWidth: stroke }} />
      <span
        className="logo-spin absolute inset-0 rounded-full border-transparent"
        style={{ borderWidth: stroke, borderTopColor: "currentColor", borderRightColor: "currentColor" }}
      />
      {!tiny && (
        <span
          className="logo-breathe relative flex items-center justify-center rounded-full bg-white shadow-sm ring-1 ring-black/5"
          style={{ width: s - stroke * 2 - 4, height: s - stroke * 2 - 4 }}
        >
          <Image
            src={logo}
            alt=""
            width={Math.round((s - stroke * 2 - 4) * 0.72)}
            height={Math.round((s - stroke * 2 - 4) * 0.72)}
            priority
          />
        </span>
      )}
    </span>
  );
}

/** Block loader for a card, section or whole page. */
export function LogoLoader({
  label = "Loading…",
  size = 56,
  className,
  fullPage,
}: {
  label?: string;
  size?: number;
  className?: string;
  /** Centre in the viewport area (route transitions). */
  fullPage?: boolean;
}) {
  return (
    <div
      className={join(
        "flex flex-col items-center justify-center gap-3 text-center",
        fullPage ? "min-h-[60vh]" : "px-6 py-12",
        className,
      )}
    >
      <LogoSpinner size={size} className="text-primary" label={label} />
      {label && <p className="text-sm font-medium text-muted">{label}</p>}
    </div>
  );
}
