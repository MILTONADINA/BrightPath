/**
 * Utility functions for responsive design
 */

export const breakpoints = {
  mobile: 640,
  tablet: 768,
  laptop: 1024,
  desktop: 1280,
} as const;

export const isMobile = () => {
  if (typeof window === "undefined") return false;
  return window.innerWidth < breakpoints.tablet;
};

export const isTablet = () => {
  if (typeof window === "undefined") return false;
  return window.innerWidth >= breakpoints.tablet && window.innerWidth < breakpoints.laptop;
};

export const isDesktop = () => {
  if (typeof window === "undefined") return false;
  return window.innerWidth >= breakpoints.laptop;
};

export const getTruncateLength = () => {
  if (isMobile()) return 20;
  if (isTablet()) return 40;
  return 60;
};

export const getItemsPerPage = () => {
  if (isMobile()) return 10;
  if (isTablet()) return 20;
  return 50;
};