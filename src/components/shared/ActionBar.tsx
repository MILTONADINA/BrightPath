/**
 * ActionBar Component
 * Sticky action bar for forms and tables (mobile-optimized)
 */

import { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface ActionBarProps {
  children: ReactNode;
  className?: string;
  sticky?: boolean;
}

export function ActionBar({ children, className, sticky = true }: ActionBarProps) {
  return (
    <div
      className={cn(
        "flex items-center justify-between gap-3 sm:gap-4 p-4 sm:p-5 border-t bg-background/95 backdrop-blur-sm",
        sticky && "sticky bottom-0 z-40 md:relative md:border-t-0 md:bg-transparent",
        "md:pb-0", // Remove bottom padding on desktop
        className
      )}
    >
      {children}
    </div>
  );
}

