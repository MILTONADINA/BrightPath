/**
 * Skip Link Component
 * Accessibility feature for keyboard navigation
 * Allows users to skip to main content
 */

import Link from '@mui/material/Link';
import { useState } from 'react';

// Style utilities available at @/lib/accessibility/styles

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
