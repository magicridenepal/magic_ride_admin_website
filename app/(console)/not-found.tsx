import { Compass, Home } from "lucide-react";
import Link from "next/link";

/** Unknown console URL, or a driver/ride id that doesn't exist. */
export default function ConsoleNotFound() {
  return (
    <div className="mx-auto mt-10 max-w-lg rounded-lg border border-border bg-surface p-8 text-center">
      <span className="mx-auto mb-4 flex size-12 items-center justify-center rounded-full bg-primary-soft text-primary">
        <Compass className="size-6" />
      </span>
      <h1 className="text-lg font-semibold">Page not found</h1>
      <p className="mt-1 text-sm text-muted">The link may be old, or the item was removed. Use the menu on the left, or go back to the overview.</p>
      <Link
        href="/"
        className="mt-6 inline-flex h-9 items-center gap-2 rounded-lg bg-primary px-3.5 text-sm font-medium text-primary-fg shadow-card hover:bg-primary-hover"
      >
        <Home className="size-4" /> Go to overview
      </Link>
    </div>
  );
}
