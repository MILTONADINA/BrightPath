import { describe, it, expect, vi, beforeAll } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

// jsdom in this runner does not provide localStorage; the page reads it on mount.
beforeAll(() => {
  if (typeof globalThis.localStorage === 'undefined') {
    const store = new Map<string, string>();
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      value: {
        getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
        setItem: (k: string, v: string) => { store.set(k, String(v)); },
        removeItem: (k: string) => { store.delete(k); },
        clear: () => { store.clear(); },
        key: (i: number) => Array.from(store.keys())[i] ?? null,
        get length() { return store.size; },
      },
    });
  }
});

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

const mockPreferences = {
  user_id: 'u1', tenant_id: 't1',
  large_text: false, high_contrast: false,
  focus_indicators: false, keyboard_navigation: false,
  screen_reader_mode: false, reduce_motion: false,
};
vi.mock('@/hooks/useAccessibility', () => ({
  useAccessibility: () => ({ preferences: mockPreferences, updatePreference: vi.fn(), isUpdating: false })
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <div data-testid="label" {...props}>{children}</div>
}));

vi.mock('@/components/ui/switch', () => ({
  Switch: ({ children, checked, id, ...props }: any) => (
    <div data-testid="switch" data-id={id} data-checked={String(!!checked)} {...props}>{children}</div>
  )
}));

vi.mock('@/components/ui/radio-group', () => ({
  RadioGroup: ({ children, ...props }: any) => <div data-testid="radiogroup" {...props}>{children}</div>,
  RadioGroupItem: ({ children, ...props }: any) => <div data-testid="radiogroupitem" {...props}>{children}</div>
}));

import AccessibilitySettings from '@/pages/AccessibilitySettings';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('AccessibilitySettings', () => {
  it('renders without crashing', () => {
    const { container } = wrap(<AccessibilitySettings />);
    expect(container).toBeTruthy();
  });

  it('reflects a stored false for focus_indicators / keyboard_navigation (no `|| true` desync)', () => {
    const { container } = wrap(<AccessibilitySettings />);
    const focus = container.querySelector('[data-id="focus-indicators"]');
    const keyboard = container.querySelector('[data-id="keyboard-nav"]');
    expect(focus).toBeTruthy();
    expect(keyboard).toBeTruthy();
    // With preferences.focus_indicators === false, the switch must render OFF.
    expect(focus?.getAttribute('data-checked')).toBe('false');
    expect(keyboard?.getAttribute('data-checked')).toBe('false');
  });
});
