import { useState, useEffect } from "react";
import { breakpoints } from "@/lib/responsive";

export function useResponsive() {
  const [windowSize, setWindowSize] = useState({
    width: typeof window !== "undefined" ? window.innerWidth : 0,
    height: typeof window !== "undefined" ? window.innerHeight : 0,
  });

  useEffect(() => {
    let timeoutId: ReturnType<typeof setTimeout>;

    function handleResize() {
      clearTimeout(timeoutId);
      timeoutId = setTimeout(() => {
        setWindowSize({
          width: window.innerWidth,
          height: window.innerHeight,
        });
      }, 150);
    }

    window.addEventListener("resize", handleResize);
    return () => {
      clearTimeout(timeoutId);
      window.removeEventListener("resize", handleResize);
    };
  }, []);

  const isMobile = windowSize.width < breakpoints.md;
  const isTablet = windowSize.width >= breakpoints.md && windowSize.width < breakpoints.lg;
  const isTabletLandscape = windowSize.width >= breakpoints.lg && windowSize.width < breakpoints.xl;
  const isDesktop = windowSize.width >= breakpoints.lg;

  return {
    windowSize,
    isMobile,
    isTablet,
    isTabletLandscape,
    isDesktop,
    breakpoints,
  };
}
