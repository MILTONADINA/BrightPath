import { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface ResponsiveContainerProps {
  children: ReactNode;
  className?: string;
}

export function ResponsiveContainer({ children, className }: ResponsiveContainerProps) {
  return (
    <div
      className={cn(
        "w-full max-w-7xl mx-auto px-5 sm:px-6 lg:px-8",
        "pb-24 md:pb-0", // Extra padding on mobile for bottom nav
        className
      )}
    >
      {children}
    </div>
  );
}