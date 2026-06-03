/**
 * Style Utilities
 * CSP-safe style helpers that avoid inline styles
 */

/**
 * Generate CSS custom properties for animation delay
 * Usage: <div className="animate-fade-in" {...getAnimationDelay(200)}>
 */
export function getAnimationDelay(delayMs: number) {
  return {
    style: {
      animationDelay: `${delayMs}ms`,
    } as React.CSSProperties,
  };
}

/**
 * Generate CSS custom properties for staggered animations
 * Usage: items.map((item, i) => <div {...getStaggeredDelay(i, 100)}>)
 */
export function getStaggeredDelay(index: number, intervalMs: number = 100) {
  return {
    style: {
      animationDelay: `${index * intervalMs}ms`,
    } as React.CSSProperties,
  };
}

/**
 * Generate inline style for progress bar width
 * CSP-safe via CSS custom property
 * Usage: <div {...getProgressStyle(75)}>
 */
export function getProgressStyle(percentage: number) {
  return {
    style: {
      '--progress-value': `${percentage}%`,
    } as React.CSSProperties,
  };
}

/**
 * Check if inline styles are necessary (error boundaries, fallbacks)
 */
export function shouldAllowInlineStyles(): boolean {
  // Only allow inline styles for error boundaries and catastrophic failures
  return typeof document === 'undefined' || !document.getElementById('root');
}

