import { describe, it, expect } from 'vitest';
import {
  TOAST_DURATION,
  TOAST_DURATIONS,
  TOAST_PLACEMENT,
  TOAST_PLACEMENT_MOBILE,
  getToastOptions,
} from '@/lib/constants/toast-config';

describe('toast-config constants', () => {
  // ------------------------------------------------------------------ TOAST_DURATION
  describe('TOAST_DURATION', () => {
    it('is 5000 ms', () => {
      expect(TOAST_DURATION).toBe(5000);
    });

    it('is a number', () => {
      expect(typeof TOAST_DURATION).toBe('number');
    });
  });

  // ------------------------------------------------------------------ TOAST_DURATIONS
  describe('TOAST_DURATIONS', () => {
    it('default equals TOAST_DURATION', () => {
      expect(TOAST_DURATIONS.default).toBe(TOAST_DURATION);
    });

    it('short is 3000 ms', () => {
      expect(TOAST_DURATIONS.short).toBe(3000);
    });

    it('long is 7000 ms', () => {
      expect(TOAST_DURATIONS.long).toBe(7000);
    });

    it('persistent is Infinity', () => {
      expect(TOAST_DURATIONS.persistent).toBe(Infinity);
    });

    it('short < default < long', () => {
      expect(TOAST_DURATIONS.short).toBeLessThan(TOAST_DURATIONS.default);
      expect(TOAST_DURATIONS.default).toBeLessThan(TOAST_DURATIONS.long);
    });
  });

  // ------------------------------------------------------------------ TOAST_PLACEMENT
  describe('TOAST_PLACEMENT', () => {
    it('is "top-right"', () => {
      expect(TOAST_PLACEMENT).toBe('top-right');
    });

    it('is a string', () => {
      expect(typeof TOAST_PLACEMENT).toBe('string');
    });
  });

  // ------------------------------------------------------------------ TOAST_PLACEMENT_MOBILE
  describe('TOAST_PLACEMENT_MOBILE', () => {
    it('is "bottom-center"', () => {
      expect(TOAST_PLACEMENT_MOBILE).toBe('bottom-center');
    });

    it('is a string', () => {
      expect(typeof TOAST_PLACEMENT_MOBILE).toBe('string');
    });

    it('differs from desktop placement', () => {
      expect(TOAST_PLACEMENT_MOBILE).not.toBe(TOAST_PLACEMENT);
    });
  });

  // ------------------------------------------------------------------ getToastOptions
  describe('getToastOptions', () => {
    it('returns default duration when called with no arguments', () => {
      const opts = getToastOptions();
      expect(opts.duration).toBe(TOAST_DURATION);
    });

    it('returns the supplied duration', () => {
      const opts = getToastOptions(3000);
      expect(opts.duration).toBe(3000);
    });

    it('returns TOAST_PLACEMENT as position', () => {
      const opts = getToastOptions();
      expect(opts.position).toBe(TOAST_PLACEMENT);
    });

    it('returns object with duration and position keys', () => {
      const opts = getToastOptions(1000);
      expect(opts).toHaveProperty('duration');
      expect(opts).toHaveProperty('position');
    });

    it('accepts 0 as a custom duration', () => {
      const opts = getToastOptions(0);
      expect(opts.duration).toBe(0);
    });

    it('accepts Infinity as a custom duration', () => {
      const opts = getToastOptions(Infinity);
      expect(opts.duration).toBe(Infinity);
    });
  });
});
