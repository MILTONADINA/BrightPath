/**
 * Motion Utilities
 * Consistent animation tokens for MUI components
 * Based on Material Design motion principles
 */

import { keyframes } from '@mui/material/styles';

// ============================================================================
// DURATION TOKENS
// ============================================================================
export const duration = {
  shortest: 150,
  shorter: 200,
  short: 250,
  standard: 300,
  complex: 375,
  enteringScreen: 225,
  leavingScreen: 195,
} as const;

// ============================================================================
// EASING TOKENS
// ============================================================================
export const easing = {
  // Standard curve for most interactions
  standard: 'cubic-bezier(0.4, 0, 0.2, 1)',
  // Deceleration for elements entering the screen
  easeOut: 'cubic-bezier(0.0, 0, 0.2, 1)',
  // Acceleration for elements leaving the screen
  easeIn: 'cubic-bezier(0.4, 0, 1, 1)',
  // Sharp curve for any elements that may return to screen
  sharp: 'cubic-bezier(0.4, 0, 0.6, 1)',
} as const;

// ============================================================================
// KEYFRAME ANIMATIONS
// ============================================================================
export const fadeIn = keyframes`
  from {
    opacity: 0;
  }
  to {
    opacity: 1;
  }
`;

export const fadeOut = keyframes`
  from {
    opacity: 1;
  }
  to {
    opacity: 0;
  }
`;

export const slideInUp = keyframes`
  from {
    opacity: 0;
    transform: translateY(16px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
`;

export const slideInDown = keyframes`
  from {
    opacity: 0;
    transform: translateY(-16px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
`;

export const scaleIn = keyframes`
  from {
    opacity: 0;
    transform: scale(0.95);
  }
  to {
    opacity: 1;
    transform: scale(1);
  }
`;

export const pulse = keyframes`
  0%, 100% {
    opacity: 1;
  }
  50% {
    opacity: 0.5;
  }
`;

export const spin = keyframes`
  from {
    transform: rotate(0deg);
  }
  to {
    transform: rotate(360deg);
  }
`;

export const shimmer = keyframes`
  0% {
    background-position: -200% 0;
  }
  100% {
    background-position: 200% 0;
  }
`;

// ============================================================================
// ANIMATION PRESETS (sx prop ready)
// ============================================================================
export const animations = {
  fadeIn: {
    animation: `${fadeIn} ${duration.standard}ms ${easing.easeOut}`,
  },
  fadeOut: {
    animation: `${fadeOut} ${duration.short}ms ${easing.easeIn}`,
  },
  slideInUp: {
    animation: `${slideInUp} ${duration.standard}ms ${easing.easeOut}`,
  },
  slideInDown: {
    animation: `${slideInDown} ${duration.standard}ms ${easing.easeOut}`,
  },
  scaleIn: {
    animation: `${scaleIn} ${duration.short}ms ${easing.easeOut}`,
  },
  pulse: {
    animation: `${pulse} 2s ${easing.standard} infinite`,
  },
  spin: {
    animation: `${spin} 1s linear infinite`,
  },
} as const;

// ============================================================================
// TRANSITION PRESETS (sx prop ready)
// ============================================================================
export const transitions = {
  default: {
    transition: `all ${duration.standard}ms ${easing.standard}`,
  },
  fast: {
    transition: `all ${duration.shorter}ms ${easing.standard}`,
  },
  slow: {
    transition: `all ${duration.complex}ms ${easing.standard}`,
  },
  color: {
    transition: `color ${duration.short}ms ${easing.standard}, background-color ${duration.short}ms ${easing.standard}`,
  },
  transform: {
    transition: `transform ${duration.standard}ms ${easing.easeOut}`,
  },
  opacity: {
    transition: `opacity ${duration.standard}ms ${easing.standard}`,
  },
} as const;

// ============================================================================
// HOVER/FOCUS EFFECTS
// ============================================================================
export const hoverEffects = {
  lift: {
    '&:hover': {
      transform: 'translateY(-2px)',
      boxShadow: 3,
    },
  },
  scale: {
    '&:hover': {
      transform: 'scale(1.02)',
    },
  },
  glow: {
    '&:hover': {
      boxShadow: '0 0 8px rgba(66, 133, 244, 0.5)',
    },
  },
} as const;

// ============================================================================
// REDUCED MOTION SUPPORT
// ============================================================================
export const reducedMotion = {
  '@media (prefers-reduced-motion: reduce)': {
    animation: 'none !important',
    transition: 'none !important',
  },
} as const;
