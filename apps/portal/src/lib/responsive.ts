/**
 * Consolidated Responsive Utilities
 * Single source of truth for responsive design helpers
 */

/**
 * Breakpoints matching Tailwind defaults
 * Enhanced with tablet-specific breakpoints for better responsive design
 */
export const breakpoints = {
  sm: 640,    // Small devices (phones)
  md: 768,    // Medium devices (tablets portrait)
  lg: 1024,   // Large devices (tablets landscape, small laptops)
  xl: 1280,   // Extra large devices (desktops)
  '2xl': 1536, // 2X large devices (large desktops)
  // Legacy aliases for backward compatibility
  mobile: 640,
  tablet: 768,
  tabletLandscape: 1024, // New: tablet landscape orientation
  laptop: 1024,
  desktop: 1280,
} as const;

/**
 * Touch-friendly minimum sizes for interactive elements (44x44px per accessibility guidelines)
 */
export const touchTarget = {
  minHeight: 'min-h-[44px]',
  minWidth: 'min-w-[44px]',
  padding: 'p-2 sm:p-3',
} as const;

/**
 * Responsive spacing scales
 */
export const spacing = {
  section: 'space-y-4 sm:space-y-5 md:space-y-6',
  stack: 'space-y-2 sm:space-y-3 md:space-y-4',
  grid: 'gap-3 sm:gap-4 md:gap-5 lg:gap-6',
  inline: 'gap-2 sm:gap-3 md:gap-4',
} as const;

/**
 * Responsive text sizes
 */
export const textSize = {
  h1: 'text-2xl sm:text-3xl md:text-4xl lg:text-5xl',
  h2: 'text-xl sm:text-2xl md:text-3xl',
  h3: 'text-lg sm:text-xl md:text-2xl',
  h4: 'text-base sm:text-lg md:text-xl',
  body: 'text-sm sm:text-base',
  caption: 'text-xs sm:text-sm',
} as const;

/**
 * Responsive container widths
 */
export const container = {
  narrow: 'max-w-full sm:max-w-xl md:max-w-2xl lg:max-w-4xl',
  default: 'max-w-full sm:max-w-[95%] md:max-w-6xl lg:max-w-7xl',
  wide: 'max-w-full sm:max-w-[98%] md:max-w-7xl lg:max-w-[90rem]',
} as const;

/**
 * Responsive grid columns
 */
export const gridCols = {
  auto: 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4',
  cards: 'grid-cols-1 md:grid-cols-2 xl:grid-cols-3',
  split: 'grid-cols-1 lg:grid-cols-2',
  stats: 'grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5',
} as const;

/**
 * Mobile-first show/hide utilities
 */
export const visibility = {
  mobileOnly: 'md:hidden',
  desktopOnly: 'hidden md:block',
  tabletUp: 'hidden sm:block',
  tabletDown: 'sm:hidden',
} as const;

/**
 * Check if device is likely touch-enabled
 */
export function isTouchDevice(): boolean {
  if (typeof window === 'undefined') return false;
  return 'ontouchstart' in window || navigator.maxTouchPoints > 0;
}

/**
 * Get current breakpoint
 */
export function getCurrentBreakpoint(): keyof typeof breakpoints | 'xs' {
  if (typeof window === 'undefined') return 'xs';

  const width = window.innerWidth;
  if (width >= breakpoints['2xl']) return '2xl';
  if (width >= breakpoints.xl) return 'xl';
  if (width >= breakpoints.lg) return 'lg';
  if (width >= breakpoints.md) return 'md';
  if (width >= breakpoints.sm) return 'sm';
  return 'xs';
}

/**
 * Legacy helper functions (for backward compatibility)
 */
export const isMobile = () => {
  if (typeof window === "undefined") return false;
  return window.innerWidth < breakpoints.tablet;
};

export const isTablet = () => {
  if (typeof window === "undefined") return false;
  return window.innerWidth >= breakpoints.tablet && window.innerWidth < breakpoints.laptop;
};

export const isTabletPortrait = () => {
  if (typeof window === "undefined") return false;
  return window.innerWidth >= breakpoints.md && window.innerWidth < breakpoints.lg;
};

export const isTabletLandscape = () => {
  if (typeof window === "undefined") return false;
  return window.innerWidth >= breakpoints.lg && window.innerWidth < breakpoints.xl;
};

export const isDesktop = () => {
  if (typeof window === "undefined") return false;
  return window.innerWidth >= breakpoints.laptop;
};

export const getTruncateLength = () => {
  if (isMobile()) return 25;
  if (isTablet()) return 45;
  return 70;
};

export const getItemsPerPage = () => {
  if (isMobile()) return 15;
  if (isTablet()) return 25;
  return 50;
};
