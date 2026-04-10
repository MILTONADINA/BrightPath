/**
 * Tests for lib/responsive.ts — pure utility constants and functions
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
  breakpoints,
  touchTarget,
  spacing,
  textSize,
  container,
  gridCols,
  visibility,
  isTouchDevice,
  getCurrentBreakpoint,
  isMobile,
  isTablet,
  isTabletPortrait,
  isTabletLandscape,
  isDesktop,
  getTruncateLength,
  getItemsPerPage,
} from '@/lib/responsive';

// Helper to set window.innerWidth
function setWidth(w: number) {
  Object.defineProperty(window, 'innerWidth', { writable: true, configurable: true, value: w });
}

describe('breakpoints', () => {
  it('sm is 640', () => expect(breakpoints.sm).toBe(640));
  it('md is 768', () => expect(breakpoints.md).toBe(768));
  it('lg is 1024', () => expect(breakpoints.lg).toBe(1024));
  it('xl is 1280', () => expect(breakpoints.xl).toBe(1280));
  it('2xl is 1536', () => expect(breakpoints['2xl']).toBe(1536));
  it('legacy mobile alias equals sm', () => expect(breakpoints.mobile).toBe(640));
  it('legacy tablet alias equals md', () => expect(breakpoints.tablet).toBe(768));
  it('legacy laptop alias equals lg', () => expect(breakpoints.laptop).toBe(1024));
  it('legacy desktop alias equals xl', () => expect(breakpoints.desktop).toBe(1280));
});

describe('static utility objects', () => {
  it('touchTarget has minimum height and width CSS class strings', () => {
    expect(touchTarget.minHeight).toContain('44px');
    expect(touchTarget.minWidth).toContain('44px');
  });

  it('spacing keys exist', () => {
    expect(spacing.section).toBeTruthy();
    expect(spacing.stack).toBeTruthy();
    expect(spacing.grid).toBeTruthy();
    expect(spacing.inline).toBeTruthy();
  });

  it('textSize has heading and body keys', () => {
    expect(textSize.h1).toBeTruthy();
    expect(textSize.body).toBeTruthy();
    expect(textSize.caption).toBeTruthy();
  });

  it('container has narrow, default, wide variants', () => {
    expect(container.narrow).toBeTruthy();
    expect(container.default).toBeTruthy();
    expect(container.wide).toBeTruthy();
  });

  it('gridCols has auto, cards, split, stats variants', () => {
    expect(gridCols.auto).toBeTruthy();
    expect(gridCols.cards).toBeTruthy();
    expect(gridCols.split).toBeTruthy();
    expect(gridCols.stats).toBeTruthy();
  });

  it('visibility has mobileOnly and desktopOnly CSS classes', () => {
    expect(visibility.mobileOnly).toBeTruthy();
    expect(visibility.desktopOnly).toBeTruthy();
    expect(visibility.tabletUp).toBeTruthy();
  });
});

describe('isTouchDevice', () => {
  it('returns a boolean', () => {
    // jsdom may or may not report touch support depending on the environment
    expect(typeof isTouchDevice()).toBe('boolean');
  });

  it('returns true when ontouchstart is set on window', () => {
    Object.defineProperty(window, 'ontouchstart', { configurable: true, value: () => {} });
    expect(isTouchDevice()).toBe(true);
    // cleanup
    // @ts-expect-error intentional
    delete window.ontouchstart;
  });

  it('returns true when maxTouchPoints > 0', () => {
    Object.defineProperty(navigator, 'maxTouchPoints', { configurable: true, get: () => 5 });
    expect(isTouchDevice()).toBe(true);
    Object.defineProperty(navigator, 'maxTouchPoints', { configurable: true, get: () => 0 });
  });
});

describe('getCurrentBreakpoint', () => {
  it('returns xs for very small width', () => {
    setWidth(320);
    expect(getCurrentBreakpoint()).toBe('xs');
  });

  it('returns sm for width at 640', () => {
    setWidth(640);
    expect(getCurrentBreakpoint()).toBe('sm');
  });

  it('returns md for width at 768', () => {
    setWidth(768);
    expect(getCurrentBreakpoint()).toBe('md');
  });

  it('returns lg for width at 1024', () => {
    setWidth(1024);
    expect(getCurrentBreakpoint()).toBe('lg');
  });

  it('returns xl for width at 1280', () => {
    setWidth(1280);
    expect(getCurrentBreakpoint()).toBe('xl');
  });

  it('returns 2xl for width at 1536', () => {
    setWidth(1536);
    expect(getCurrentBreakpoint()).toBe('2xl');
  });
});

describe('isMobile / isTablet / isDesktop helpers', () => {
  it('isMobile returns true for width < 768', () => {
    setWidth(375);
    expect(isMobile()).toBe(true);
  });

  it('isMobile returns false for width >= 768', () => {
    setWidth(768);
    expect(isMobile()).toBe(false);
  });

  it('isTablet returns true for 768 <= width < 1024', () => {
    setWidth(900);
    expect(isTablet()).toBe(true);
  });

  it('isTablet returns false for desktop width', () => {
    setWidth(1440);
    expect(isTablet()).toBe(false);
  });

  it('isTabletPortrait returns true for 768 <= width < 1024', () => {
    setWidth(800);
    expect(isTabletPortrait()).toBe(true);
  });

  it('isTabletLandscape returns true for 1024 <= width < 1280', () => {
    setWidth(1100);
    expect(isTabletLandscape()).toBe(true);
  });

  it('isDesktop returns true for width >= 1024', () => {
    setWidth(1440);
    expect(isDesktop()).toBe(true);
  });
});

describe('getTruncateLength', () => {
  it('returns 25 on mobile', () => {
    setWidth(375);
    expect(getTruncateLength()).toBe(25);
  });

  it('returns 45 on tablet', () => {
    setWidth(900);
    expect(getTruncateLength()).toBe(45);
  });

  it('returns 70 on desktop', () => {
    setWidth(1440);
    expect(getTruncateLength()).toBe(70);
  });
});

describe('getItemsPerPage', () => {
  it('returns 15 on mobile', () => {
    setWidth(375);
    expect(getItemsPerPage()).toBe(15);
  });

  it('returns 25 on tablet', () => {
    setWidth(900);
    expect(getItemsPerPage()).toBe(25);
  });

  it('returns 50 on desktop', () => {
    setWidth(1440);
    expect(getItemsPerPage()).toBe(50);
  });
});
