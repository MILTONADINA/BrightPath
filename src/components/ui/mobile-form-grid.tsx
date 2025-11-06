/**
 * Mobile Form Grid
 * Responsive grid that stacks on mobile, side-by-side on desktop
 */

import * as React from "react";
import { cn } from "@/lib/utils";

interface MobileFormGridProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
  /** Number of columns on desktop (default: 2) */
  cols?: 1 | 2 | 3 | 4;
}

export function MobileFormGrid({ children, className, cols = 2, ...props }: MobileFormGridProps) {
  const gridClasses = {
    1: "grid-cols-1",
    2: "grid-cols-1 sm:grid-cols-2",
    3: "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3",
    4: "grid-cols-1 sm:grid-cols-2 lg:grid-cols-4",
  };

  return (
    <div
      className={cn("grid gap-4", gridClasses[cols], className)}
      {...props}
    >
      {children}
    </div>
  );
}

