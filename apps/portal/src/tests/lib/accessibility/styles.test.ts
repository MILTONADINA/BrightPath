/**
 * Tests for lib/accessibility/styles.ts
 */

import { describe, it, expect } from 'vitest';
import {
  focusVisibleStyles,
  srOnly,
  highContrastStyles,
  minTouchTarget,
  accessibleHide,
} from '@/lib/accessibility/styles';

describe('accessibility/styles', () => {
  describe('focusVisibleStyles', () => {
    it('is exported and is an object', () => {
      expect(focusVisibleStyles).toBeDefined();
      expect(typeof focusVisibleStyles).toBe('object');
    });

    it('contains &:focus-visible key', () => {
      expect(focusVisibleStyles).toHaveProperty('&:focus-visible');
    });

    it('focus-visible has outline properties', () => {
      const inner = focusVisibleStyles['&:focus-visible'];
      expect(inner).toHaveProperty('outline');
      expect(inner).toHaveProperty('outlineColor');
      expect(inner).toHaveProperty('outlineOffset');
    });

    it('outline is 2px solid', () => {
      expect(focusVisibleStyles['&:focus-visible'].outline).toBe('2px solid');
    });
  });

  describe('srOnly', () => {
    it('is exported and is an object', () => {
      expect(srOnly).toBeDefined();
      expect(typeof srOnly).toBe('object');
    });

    it('positions element absolutely', () => {
      expect(srOnly.position).toBe('absolute');
    });

    it('uses 1px dimensions', () => {
      expect(srOnly.width).toBe('1px');
      expect(srOnly.height).toBe('1px');
    });

    it('clips content', () => {
      expect(srOnly).toHaveProperty('clip');
      expect(srOnly).toHaveProperty('overflow', 'hidden');
    });

    it('has correct margin', () => {
      expect(srOnly.margin).toBe('-1px');
    });
  });

  describe('highContrastStyles', () => {
    it('is exported and is an object', () => {
      expect(highContrastStyles).toBeDefined();
      expect(typeof highContrastStyles).toBe('object');
    });

    it('contains forced-colors media query', () => {
      expect(highContrastStyles).toHaveProperty('@media (forced-colors: active)');
    });

    it('sets borderColor and color to CanvasText', () => {
      const inner = highContrastStyles['@media (forced-colors: active)'];
      expect(inner.borderColor).toBe('CanvasText');
      expect(inner.color).toBe('CanvasText');
    });
  });

  describe('minTouchTarget', () => {
    it('is exported and is an object', () => {
      expect(minTouchTarget).toBeDefined();
      expect(typeof minTouchTarget).toBe('object');
    });

    it('has minWidth of 44', () => {
      expect(minTouchTarget.minWidth).toBe(44);
    });

    it('has minHeight of 44', () => {
      expect(minTouchTarget.minHeight).toBe(44);
    });
  });

  describe('accessibleHide', () => {
    it('is exported and is an object', () => {
      expect(accessibleHide).toBeDefined();
      expect(typeof accessibleHide).toBe('object');
    });

    it('sets display to none', () => {
      expect(accessibleHide.display).toBe('none');
    });

    it('sets visibility to hidden', () => {
      expect(accessibleHide.visibility).toBe('hidden');
    });
  });
});
