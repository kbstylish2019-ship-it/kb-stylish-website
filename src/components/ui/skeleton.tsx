import * as React from "react";
import { cn } from "@/lib/utils";

/** Pulsing placeholder block; give it the size of what it stands in for to avoid layout shift. */
function Skeleton({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div aria-hidden="true" className={cn("animate-pulse rounded-lg bg-gray-200/80", className)} {...props} />;
}

export { Skeleton };
