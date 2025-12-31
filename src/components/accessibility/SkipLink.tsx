/**
 * Skip Link Component
 * Accessibility feature for keyboard navigation
 * Allows users to skip to main content
 */

import Link from '@mui/material/Link';
import { useState } from 'react';

interface SkipLinkProps {
  /**
   * ID of the main content element to skip to
   */
  mainContentId?: string;
  /**
   * Skip link label text
   */
  label?: string;
}

export function SkipLink({ 
  mainContentId = 'main-content',
  label = 'Skip to main content'
}: SkipLinkProps) {
  const [focused, setFocused] = useState(false);

  return (
    <Link
      href={`#${mainContentId}`}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      sx={{
        position: 'fixed',
        top: 8,
        left: 8,
        zIndex: 9999,
        bgcolor: 'primary.main',
        color: 'primary.contrastText',
        px: 3,
        py: 1.5,
        borderRadius: 1,
        textDecoration: 'none',
        fontWeight: 500,
        fontSize: '0.875rem',
        boxShadow: 3,
        transform: focused ? 'translateY(0)' : 'translateY(-100%)',
        opacity: focused ? 1 : 0,
        transition: 'transform 0.2s ease, opacity 0.2s ease',
        '&:focus': {
          outline: '2px solid',
          outlineColor: 'primary.dark',
          outlineOffset: 2,
        },
      }}
    >
      {label}
    </Link>
  );
}

/**
 * Focus Visible Styles
 * Consistent focus indicator for interactive elements
 */
// eslint-disable-next-line react-refresh/only-export-components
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
// eslint-disable-next-line react-refresh/only-export-components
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
// eslint-disable-next-line react-refresh/only-export-components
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
// eslint-disable-next-line react-refresh/only-export-components
export const minTouchTarget = {
  minWidth: 44,
  minHeight: 44,
} as const;

/**
 * Accessible Hide
 * Hides element from all users including screen readers
 */
// eslint-disable-next-line react-refresh/only-export-components
export const accessibleHide = {
  display: 'none',
  visibility: 'hidden',
} as const;
