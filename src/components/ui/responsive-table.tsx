import { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface ResponsiveTableProps {
  children: ReactNode;
  className?: string;
}

/**
 * Responsive table wrapper that:
 * - Allows horizontal scrolling on mobile
 * - Shows full table on tablet and desktop
 * - Adds touch-friendly scroll indicators
 */
export function ResponsiveTable({ children, className }: ResponsiveTableProps) {
  return (
    <div className={cn("relative w-full", className)}>
      {/* Scroll indicator shadows */}
      <div className="absolute inset-0 pointer-events-none">
        <div className="absolute inset-y-0 left-0 w-4 bg-gradient-to-r from-background to-transparent z-10 md:hidden" />
        <div className="absolute inset-y-0 right-0 w-4 bg-gradient-to-l from-background to-transparent z-10 md:hidden" />
      </div>
      
      {/* Scrollable container */}
      <div className="overflow-x-auto -mx-2 px-2 sm:-mx-4 sm:px-4 md:mx-0 md:px-0">
        <div className="min-w-full inline-block align-middle">
          {children}
        </div>
      </div>
      
      {/* Mobile scroll hint */}
      <p className="text-xs text-muted-foreground mt-2 md:hidden text-center">
        ← Scroll horizontally to see more →
      </p>
    </div>
  );
}
