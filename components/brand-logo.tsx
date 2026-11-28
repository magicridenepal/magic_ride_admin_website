import Image from "next/image";
import logo from "@/public/magic-ride-logo.png";

/**
 * Magic Ride logo on a white rounded tile — same mark as the mobile app header and launcher icon.
 * Rendered from Server Components (login pages), so it must not import helpers from "use client" files.
 */
export function BrandLogo({ size = 32, className }: { size?: number; className?: string }) {
  return (
    <span
      className={["flex shrink-0 items-center justify-center rounded-xl bg-white ring-1 ring-black/5 shadow-sm", className]
        .filter(Boolean)
        .join(" ")}
      style={{ width: size, height: size }}
    >
      <Image src={logo} alt="Magic Ride" width={Math.round(size * 0.78)} height={Math.round(size * 0.78)} priority />
    </span>
  );
}
