/**
 * Mobile Layout Wrapper
 * Provides mobile-optimized layout with bottom navigation
 * Only shows on mobile devices (<768px)
 */

import { useEffect, useState } from "react";
import { BottomNavigation } from "./BottomNavigation";
import { Box } from "@mui/material";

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
    <Box sx={{ position: 'relative', minHeight: '100vh' }}>
      <Box
        component="main"
        sx={{ pb: showBottomNav && isMobile ? 10 : 8 }}
      >
        {children}
      </Box>
      {showBottomNav && isMobile && <BottomNavigation />}
    </Box>
  );
}

