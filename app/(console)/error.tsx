"use client";

import { AlertTriangle, Home, RefreshCw } from "lucide-react";
import Link from "next/link";
import { useEffect } from "react";
import { Button, Card } from "@/components/ui/primitives";

/** Catches unexpected crashes inside a console page; the sidebar keeps working. */
export default function ConsoleError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  const digest = error instanceof Error ? (error as Error & { digest?: string }).digest : undefined;

  return (
    <Card className="mx-auto mt-10 max-w-lg p-8 text-center">
      <span className="mx-auto mb-4 flex size-12 items-center justify-center rounded-full bg-danger-soft text-danger">
        <AlertTriangle className="size-6" />
      </span>
      <h1 className="text-lg font-semibold">Something went wrong on this page</h1>
      <p className="mt-1 text-sm text-muted">
        Nothing was changed. Try again — if it keeps happening, send the reference below to the tech team.
      </p>
      {digest && <p className="mt-3 font-mono text-[11px] text-subtle">Reference: {digest}</p>}
      <div className="mt-6 flex justify-center gap-2">
        <Button variant="primary" icon={<RefreshCw className="size-4" />} onClick={() => retry()}>
          Try again
        </Button>
        <Link
          href="/"
          className="inline-flex h-9 items-center gap-2 rounded-lg border border-border bg-surface px-3.5 text-sm font-medium shadow-card hover:bg-surface-2"
        >
          <Home className="size-4" /> Go to overview
        </Link>
      </div>
    </Card>
  );
}
