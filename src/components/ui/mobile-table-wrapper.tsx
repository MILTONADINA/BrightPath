/**
 * Mobile Table Wrapper
 * Ensures all tables have horizontal scroll on mobile devices
 */

import * as React from "react";
import { cn } from "@/lib/utils";

interface MobileTableWrapperProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
  /** Optional caption for screen readers */
  caption?: string;
}

export function MobileTableWrapper({ children, className, caption, ...props }: MobileTableWrapperProps) {
  return (
    <div className="border rounded-lg overflow-hidden">
      {caption && (
        <div className="sr-only">{caption}</div>
      )}
      <div className={cn("overflow-x-auto", className)} {...props}>
        {children}
      </div>
    </div>
  );
}

