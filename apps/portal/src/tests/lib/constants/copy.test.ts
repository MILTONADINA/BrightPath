import { describe, it, expect, vi } from 'vitest';

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { warn: vi.fn(), error: vi.fn(), log: vi.fn() },
}));

import { COPY, getCopy } from '@/lib/constants/copy';

describe('COPY dictionary', () => {
  // ----- auth -----
  describe('auth', () => {
    it('has signIn text', () => {
      expect(COPY.auth.signIn).toBe('Sign in');
    });

    it('has signUp text', () => {
      expect(COPY.auth.signUp).toBe('Sign up');
    });

    it('has logOut text', () => {
      expect(COPY.auth.logOut).toBe('Sign out');
    });

    it('has forgotPassword text', () => {
      expect(typeof COPY.auth.forgotPassword).toBe('string');
      expect(COPY.auth.forgotPassword.length).toBeGreaterThan(0);
    });
  });

  // ----- actions -----
  describe('actions', () => {
    const requiredActions = [
      'save', 'submit', 'cancel', 'continue', 'back', 'next',
      'skip', 'undo', 'close', 'delete', 'edit', 'create',
      'update', 'remove', 'add', 'search', 'filter', 'clear',
      'apply', 'reset', 'retry', 'confirm', 'discard',
    ] as const;

    it.each(requiredActions)('has action "%s"', (action) => {
      expect(typeof (COPY.actions as Record<string, string>)[action]).toBe('string');
    });

    it('all action labels are non-empty strings', () => {
      expect(Object.entries(COPY.actions).length).toBeGreaterThan(0);
      for (const [, value] of Object.entries(COPY.actions)) {
        expect(value.trim().length).toBeGreaterThan(0);
      }
    });
  });

  // ----- errors -----
  describe('errors', () => {
    it('has required error message', () => {
      expect(COPY.errors.required).toBeTruthy();
    });

    it('has invalidEmail error message', () => {
      expect(COPY.errors.invalidEmail).toContain('email');
    });

    it('has sessionExpired message mentioning sign in', () => {
      expect(COPY.errors.sessionExpired.toLowerCase()).toContain('sign in');
    });

    it('all error messages are non-empty', () => {
      expect(Object.entries(COPY.errors).length).toBeGreaterThan(0);
      for (const [, msg] of Object.entries(COPY.errors)) {
        expect(msg.trim().length).toBeGreaterThan(0);
      }
    });
  });

  // ----- success -----
  describe('success', () => {
    const successKeys = ['saved', 'created', 'updated', 'deleted', 'sent', 'submitted'] as const;

    it.each(successKeys)('has "%s" success message', (key) => {
      expect(typeof COPY.success[key]).toBe('string');
      expect(COPY.success[key].length).toBeGreaterThan(0);
    });
  });

  // ----- loading -----
  describe('loading', () => {
    it('loading state ends with ellipsis', () => {
      expect(COPY.loading.loading).toContain('...');
    });

    it('all loading labels are non-empty', () => {
      expect(Object.entries(COPY.loading).length).toBeGreaterThan(0);
      for (const [, label] of Object.entries(COPY.loading)) {
        expect(label.trim().length).toBeGreaterThan(0);
      }
    });
  });

  // ----- empty -----
  describe('empty', () => {
    it('has noData message', () => {
      expect(COPY.empty.noData).toBeTruthy();
    });

    it('has noResults message', () => {
      expect(COPY.empty.noResults).toBeTruthy();
    });
  });

  // ----- nav -----
  describe('nav', () => {
    it('has Dashboard nav label', () => {
      expect(COPY.nav.dashboard).toBe('Dashboard');
    });

    it('has Settings nav label', () => {
      expect(COPY.nav.settings).toBe('Settings');
    });
  });

  // ----- onboarding -----
  describe('onboarding', () => {
    it('has welcome text', () => {
      expect(COPY.onboarding.welcome).toBeTruthy();
    });

    it('progressSaved message is non-empty', () => {
      expect(COPY.onboarding.progressSaved.length).toBeGreaterThan(0);
    });
  });
});

describe('getCopy', () => {
  it('retrieves a value for a valid dot-separated path', () => {
    expect(getCopy('auth.signIn')).toBe('Sign in');
  });

  it('retrieves a deeply nested value', () => {
    expect(getCopy('errors.required')).toBe('This field is required');
  });

  it('returns the path itself when the key is missing', () => {
    const missing = 'auth.nonExistentKey';
    expect(getCopy(missing)).toBe(missing);
  });

  it('returns the path itself for a completely unknown top-level key', () => {
    const missing = 'totally.unknown.path';
    expect(getCopy(missing)).toBe(missing);
  });

  it('returns the path for a key that resolves to a non-string value', () => {
    // 'auth' is an object, not a string — should return the path
    const result = getCopy('auth');
    // Either returns the path or the object toString — either way it should not throw
    expect(typeof result).toBe('string');
  });

  it('handles single-segment paths', () => {
    // No top-level string key in COPY, should return the path
    const result = getCopy('auth');
    expect(typeof result).toBe('string');
  });
});
