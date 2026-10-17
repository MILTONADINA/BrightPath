import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

const accessibilityState = vi.hoisted(() => ({
  preferences: {
    high_contrast: false,
    large_text: false,
    reduce_motion: false,
    focus_indicators: false,
    keyboard_navigation: false,
  },
  updatePreference: vi.fn(),
}));
vi.mock('@/hooks/useAccessibility', () => ({
  useAccessibility: () => ({
    preferences: accessibilityState.preferences,
    updatePreference: accessibilityState.updatePreference,
    isUpdating: false,
  }),
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <div data-testid="label" {...props}>{children}</div>
}));

vi.mock('@/components/ui/switch', () => ({
  Switch: ({ id, checked, onCheckedChange, disabled }: any) => (
    <button
      data-testid={id}
      data-checked={String(checked)}
      disabled={disabled}
      onClick={() => onCheckedChange?.(!checked)}
    />
  ),
}));

vi.mock('@/components/ui/sheet', () => ({
  Sheet: ({ children }: any) => <div>{children}</div>,
  SheetTrigger: ({ children }: any) => <div>{children}</div>,
  SheetContent: ({ children }: any) => <div>{children}</div>,
  SheetHeader: ({ children }: any) => <div>{children}</div>,
  SheetTitle: ({ children }: any) => <div>{children}</div>,
  SheetDescription: ({ children }: any) => <div>{children}</div>,
}));

import { AccessibilityMenu } from '@/components/accessibility/AccessibilityMenu';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('AccessibilityMenu', () => {
  it('renders AccessibilityMenu without crashing', () => {
    const { container } = wrap(<AccessibilityMenu />);
    expect(container).toBeTruthy();
  });

  it('renders a persisted false focus preference as off and omits the inert keyboard switch', () => {
    const { getByTestId, queryByText } = wrap(<AccessibilityMenu />);
    expect(getByTestId('focus-indicators')).toHaveAttribute('data-checked', 'false');
    expect(queryByText('Keyboard Navigation')).toBeNull();
  });
});
