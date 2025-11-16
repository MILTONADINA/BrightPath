/**
 * Mobile Layout Wrapper
 * Provides mobile-optimized layout with bottom navigation
 * Only shows on mobile devices (<768px)
 */

import { useEffect, useState } from "react";
import { BottomNavigation } from "./BottomNavigation";
import { cn } from "@/lib/utils";

interface MobileLayoutProps {
  children: React.ReactNode;
  showBottomNav?: boolean;
}

export function MobileLayout({ children, showBottomNav = true }: MobileLayoutProps) {
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const checkMobile = () => {
      setIsMobile(window.innerWidth < 768);
    };

    checkMobile();
    window.addEventListener("resize", checkMobile);
    return () => window.removeEventListener("resize", checkMobile);
  }, []);

  return (
    <div className="relative min-h-screen">
      <main className={cn("pb-16", showBottomNav && isMobile && "pb-20")}>
        {children}
      </main>
      {showBottomNav && isMobile && <BottomNavigation />}
    </div>
  );
}

