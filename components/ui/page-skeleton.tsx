import { Skeleton } from "./primitives";

/** Fallback for detail pages while route params resolve. */
export function DetailSkeleton() {
  return (
    <div>
      <Skeleton className="mb-4 h-4 w-28" />
      <Skeleton className="mb-8 h-8 w-64" />
      <div className="grid gap-6 lg:grid-cols-3">
        <Skeleton className="h-80 lg:col-span-2" />
        <Skeleton className="h-80" />
      </div>
    </div>
  );
}
