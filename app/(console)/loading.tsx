import { LogoLoader } from "@/components/ui/logo-spinner";

/** Shown instantly while a console page loads (the sidebar and header stay in place). */
export default function ConsoleLoading() {
  return <LogoLoader label="Loading…" fullPage />;
}
