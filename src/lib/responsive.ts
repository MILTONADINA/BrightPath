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
  if (isMobile()) return 25;
  if (isTablet()) return 45;
  return 70;
};

export const getItemsPerPage = () => {
  if (isMobile()) return 15;
  if (isTablet()) return 25;
  return 50;
};