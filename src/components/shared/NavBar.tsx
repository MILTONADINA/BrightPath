/**
 * NavBar Component
 * Standardized glassmorphism header component
 */

import { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface NavBarProps {
  children: ReactNode;
  className?: string;
  scrolled?: boolean;
}

export function NavBar({ children, className, scrolled = false }: NavBarProps) {
  return (
    <nav
      className={cn(
        "sticky top-0 z-50 border-b bg-background/80 backdrop-blur-sm supports-[backdrop-filter]:bg-background/60 transition-shadow duration-300",
        scrolled && "shadow-md",
        className
      )}
    >
      {children}
    </nav>
  );
}

// Export as namespace for future extensions
export const NavBarGlass = NavBar;

