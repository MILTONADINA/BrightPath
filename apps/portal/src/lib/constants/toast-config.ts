/**
 * Toast Configuration
 * Standardized toast duration and placement (Google-style)
 */

// Get toast duration from config (default: 5000ms)

// Get toast duration from config (default: 5000ms)
export const TOAST_DURATION = 5000;

// Standard toast durations
export const TOAST_DURATIONS = {
  default: TOAST_DURATION,
  short: 3000,
  long: 7000,
  persistent: Infinity, // For toasts that need user action
} as const;

// Toast placement (Google-style: top-right on desktop)
export const TOAST_PLACEMENT = "top-right" as const;
export const TOAST_PLACEMENT_MOBILE = "bottom-center" as const;

// Helper function to get standardized toast options
export function getToastOptions(duration?: number) {
  return {
    duration: duration ?? TOAST_DURATION,
    position: TOAST_PLACEMENT,
  };
}

