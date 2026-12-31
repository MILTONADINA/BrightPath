/**
 * INV-TRUTH-003 — the accessibility toggles must have a real effect.
 *
 * `large-text` and `focus-indicators` were toggled onto <html> with no rule
 * defined anywhere in the portal, so "Large Text" and "Focus Indicators"
 * persisted (localStorage + backend) while nothing on screen changed. These
 * tests assert the APPLIED effect (the computed root font size, a focus-ring
 * rule that actually exists), not the class name — a class name is exactly
 * what the defect had.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';
import React from 'react';

function installLocalStorage() {
  const store = new Map<string, string>();
  const mock: Storage = {
    getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
    setItem: (k: string, v: string) => { store.set(k, String(v)); },
    removeItem: (k: string) => { store.delete(k); },
    clear: () => { store.clear(); },
    key: (i: number) => Array.from(store.keys())[i] ?? null,
    get length() { return store.size; },
  };
  Object.defineProperty(globalThis, 'localStorage', { value: mock, configurable: true, writable: true });
  if (typeof window !== 'undefined') {
    Object.defineProperty(window, 'localStorage', { value: mock, configurable: true, writable: true });
  }
}
installLocalStorage();

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/api/accessibility-preferences', () => ({
  fetchAccessibilityPreferences: vi.fn().mockResolvedValue(null),
  upsertAccessibilityPreferences: vi.fn().mockResolvedValue({}),
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'u1', tenant_id: 't1', school_id: 's1' },
    user: { id: 'u1' },
    tenantId: 't1',
    getCurrentTenantId: () => 't1',
    roles: [{ role: 'admin' }],
    hasRole: () => true,
  }),
}));

vi.mock('@/lib/authorization/checkPermissions', () => ({
  requirePermission: vi.fn().mockResolvedValue(true),
}));

vi.mock('@/lib/audit/auditLogger', () => ({
  logAuditEvent: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('@/hooks/useToast', () => ({
  useToast: () => ({ toast: vi.fn() }),
}));

import { useAccessibility } from '@/hooks/useAccessibility';
import {
  ACCESSIBILITY_STYLE_ELEMENT_ID,
  LARGE_TEXT_ROOT_FONT_SIZE,
} from '@/lib/accessibility/preference-effects';

const wrapper = ({ children }: { children: React.ReactNode }) => {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
};

function styleRules(): string[] {
  const el = document.getElementById(ACCESSIBILITY_STYLE_ELEMENT_ID) as HTMLStyleElement | null;
  if (!el?.sheet) return [];
  return Array.from(el.sheet.cssRules).map((r) => r.cssText);
}

describe('useAccessibility applies its preferences', () => {
  beforeEach(() => {
    installLocalStorage();
    document.documentElement.className = '';
    document.documentElement.removeAttribute('style');
    document.getElementById(ACCESSIBILITY_STYLE_ELEMENT_ID)?.remove();
  });

  it('Large Text actually increases the root font size', async () => {
    const { result } = renderHook(() => useAccessibility(), { wrapper });

    // Off by default: no root scaling is applied.
    await waitFor(() =>
      expect(document.getElementById(ACCESSIBILITY_STYLE_ELEMENT_ID)).not.toBeNull(),
    );
    expect(getComputedStyle(document.documentElement).fontSize).not.toBe(
      LARGE_TEXT_ROOT_FONT_SIZE,
    );

    await act(async () => {
      result.current.updatePreference({ large_text: true });
    });

    await waitFor(() =>
      expect(getComputedStyle(document.documentElement).fontSize).toBe(
        LARGE_TEXT_ROOT_FONT_SIZE,
      ),
    );
  });

  it('Focus Indicators installs a focus-ring rule, and removing it takes the ring away', async () => {
    const { result } = renderHook(() => useAccessibility(), { wrapper });

    // focus_indicators defaults to true.
    await waitFor(() =>
      expect(document.documentElement.classList.contains('focus-indicators')).toBe(true),
    );
    const rules = styleRules();
    const focusRule = rules.find((r) => r.includes('focus-indicators') && r.includes('focus-visible'));
    expect(focusRule, `no focus-indicators rule in: ${rules.join(' | ')}`).toBeDefined();
    expect(focusRule).toMatch(/outline/);

    await act(async () => {
      result.current.updatePreference({ focus_indicators: false });
    });
    await waitFor(() =>
      expect(document.documentElement.classList.contains('focus-indicators')).toBe(false),
    );
  });

  it('leaves the sibling preferences working', async () => {
    const { result } = renderHook(() => useAccessibility(), { wrapper });
    await act(async () => {
      result.current.updatePreference({ high_contrast: true, reduce_motion: true });
    });
    await waitFor(() => {
      expect(document.documentElement.classList.contains('high-contrast')).toBe(true);
      expect(document.documentElement.classList.contains('reduced-motion')).toBe(true);
    });
  });
});
