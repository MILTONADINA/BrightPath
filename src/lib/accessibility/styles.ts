/**
 * Accessibility Styles shared constants
 */

/**
 * Focus Visible Styles
 * Consistent focus indicator for interactive elements
 */
export const focusVisibleStyles = {
  '&:focus-visible': {
    outline: '2px solid',
    outlineColor: 'primary.main',
    outlineOffset: 2,
  },
} as const;

/**
 * Screen Reader Only Styles
 * Visually hide content but keep it accessible to screen readers
 */
export const srOnly = {
  position: 'absolute',
  width: '1px',
  height: '1px',
  padding: 0,
  margin: '-1px',
  overflow: 'hidden',
  clip: 'rect(0, 0, 0, 0)',
  whiteSpace: 'nowrap',
  border: 0,
} as const;

/**
 * High Contrast Mode Support
 * Ensures content is visible in Windows High Contrast Mode
 */
export const highContrastStyles = {
  '@media (forced-colors: active)': {
    borderColor: 'CanvasText',
    color: 'CanvasText',
  },
} as const;

/**
 * Minimum Touch Target Size
 * Ensures interactive elements meet WCAG 2.5.5 minimum size
 */
export const minTouchTarget = {
  minWidth: 44,
  minHeight: 44,
} as const;

/**
 * Accessible Hide
 * Hides element from all users including screen readers
 */
export const accessibleHide = {
  display: 'none',
  visibility: 'hidden',
} as const;
