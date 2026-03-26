/**
 * Mobile Detection Hooks
 * 
 * React hooks for responsive design and mobile device detection
 */

import { useState, useEffect } from 'react';

/**
 * Hook to detect if the current viewport is mobile-sized
 * Uses matchMedia for reliable detection with SSR support
 */
export function useIsMobile(breakpoint = 768) {
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const mediaQuery = window.matchMedia(`(max-width: ${breakpoint}px)`);
    
    // Set initial value
    setIsMobile(mediaQuery.matches);
    
    // Create event listener
    const handler = (event: MediaQueryListEvent) => {
      setIsMobile(event.matches);
    };
    
    // Listen for changes
    mediaQuery.addEventListener('change', handler);
    
    // Cleanup
    return () => mediaQuery.removeEventListener('change', handler);
  }, [breakpoint]);

  return isMobile;
}

/**
 * Hook to detect if device is in portrait orientation
 */
export function useIsPortrait() {
  const [isPortrait, setIsPortrait] = useState(false);

  useEffect(() => {
    const mediaQuery = window.matchMedia('(orientation: portrait)');
    
    setIsPortrait(mediaQuery.matches);
    
    const handler = (event: MediaQueryListEvent) => {
      setIsPortrait(event.matches);
    };
    
    mediaQuery.addEventListener('change', handler);
    
    return () => mediaQuery.removeEventListener('change', handler);
  }, []);

  return isPortrait;
}

/**
 * Hook to detect if device supports touch
 */
export function useIsTouchDevice() {
  const [isTouch, setIsTouch] = useState(false);

  useEffect(() => {
    setIsTouch('ontouchstart' in window || navigator.maxTouchPoints > 0);
  }, []);

  return isTouch;
}
