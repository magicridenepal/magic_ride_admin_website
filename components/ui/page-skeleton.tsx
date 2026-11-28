import { LogoLoader } from "./logo-spinner";

/** Fallback for detail pages while route params / data resolve. */
export function DetailSkeleton({ label = "Loading details…" }: { label?: string }) {
  return <LogoLoader label={label} fullPage />;
}
