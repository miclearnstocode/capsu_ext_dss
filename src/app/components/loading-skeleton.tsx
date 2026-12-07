import type { ReactNode } from "react";

export function Skeleton({ className }: { className: string }) {
  return <span aria-hidden="true" className={`block rounded-md bg-[#e4ebf8] motion-safe:animate-pulse ${className}`} />;
}

type Variant = "cards" | "table" | "list" | "form" | "lines";
type LoadingSkeletonProps = {
  variant?: Variant;
  rows?: number;
  label?: string;
};

const panel = "rounded-2xl border border-[#e4eafa] bg-white shadow-sm";

export function LoadingSkeleton({ variant = "list", rows = 4, label = "Loading content" }: LoadingSkeletonProps) {
  const items = Array.from({ length: rows }, (_, index) => index);
  let layout: ReactNode;

  if (variant === "cards") {
    layout = (
      <div className="workspace-card-grid">
        {items.map((index) => (
          <div key={index} className={`${panel} space-y-3 p-5`}>
            <Skeleton className="size-10 rounded-xl" />
            <Skeleton className="h-4 w-3/5" />
            <Skeleton className="h-3 w-full" />
            <Skeleton className="h-3 w-2/3" />
          </div>
        ))}
      </div>
    );
  } else if (variant === "form") {
    layout = (
      <div className={`${panel} grid gap-4 p-5 sm:grid-cols-2`}>
        {items.map((index) => (
          <div key={index} className="space-y-2">
            <Skeleton className="h-3 w-24" />
            <Skeleton className="h-10 w-full rounded-xl" />
          </div>
        ))}
      </div>
    );
  } else if (variant === "table") {
    layout = (
      <div className={`${panel} overflow-hidden`}>
        <div className="border-b border-slate-100 bg-slate-50 px-4 py-4">
          <Skeleton className="h-4 w-40 max-w-full" />
        </div>
        <div className="divide-y divide-slate-100">
          {items.map((index) => (
            <div key={index} className="grid grid-cols-3 items-center gap-3 p-4 sm:grid-cols-4 sm:gap-6">
              <Skeleton className="h-3 w-4/5" />
              <Skeleton className="h-3 w-3/5" />
              <Skeleton className="h-3 w-2/3" />
              <Skeleton className="hidden h-3 w-1/2 sm:block" />
            </div>
          ))}
        </div>
      </div>
    );
  } else if (variant === "lines") {
    layout = (
      <div className="space-y-3">
        {items.map((index) => <Skeleton key={index} className={`h-3 ${index % 2 === 0 ? "w-full" : "w-2/3"}`} />)}
      </div>
    );
  } else {
    layout = (
      <div className="space-y-3">
        {items.map((index) => (
          <div key={index} className={`${panel} flex items-center gap-3 p-4`}>
            <Skeleton className="size-10 shrink-0 rounded-full" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-4 w-3/5" />
              <Skeleton className="h-3 w-2/5" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div role="status">
      <span className="sr-only">{label}</span>
      <div aria-hidden="true">{layout}</div>
    </div>
  );
}

export function PageSkeleton({ variant = "cards", rows = 6, label = "Loading page" }: LoadingSkeletonProps) {
  return (
    <div>
      <div className="mb-6 space-y-3">
        <Skeleton className="h-9 w-64 max-w-full" />
        <Skeleton className="h-4 w-96 max-w-full" />
      </div>
      <LoadingSkeleton variant={variant} rows={rows} label={label} />
    </div>
  );
}
