import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const mockNavigate = vi.fn();

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => mockNavigate, useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

// Profile WITHOUT tenant_id so the /setup choice gate renders its cards
// (a profile with tenant_id triggers an immediate redirect to /dashboard).
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', full_name: 'Test User' }, roles: [], hasRole: () => false, isLoading: false, user: { id: 'u1', email: 'new@school.test' } }) }));

vi.mock('@/hooks/useToast', () => ({ useToast: () => ({ toast: vi.fn() }) }));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

vi.mock('@/components/ui/alert', () => ({
  Alert: ({ children, ...props }: any) => <div data-testid="alert" {...props}>{children}</div>,
  AlertDescription: ({ children, ...props }: any) => <div data-testid="alertdescription" {...props}>{children}</div>
}));

import Setup from '@/pages/Setup';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('Setup', () => {
  beforeEach(() => {
    mockNavigate.mockClear();
  });

  it('renders without crashing', () => {
    const { container } = wrap(<Setup />);
    expect(container).toBeTruthy();
  });

  it('renders both setup choice cards', () => {
    const { getByText } = wrap(<Setup />);
    expect(getByText('Standalone School')).toBeTruthy();
    expect(getByText('Group of Schools')).toBeTruthy();
  });

  // Regression for R8-02: handleSetupChoice called a mis-destructured useState
  // value (`setSetupChoice`), throwing "setSetupChoice is not a function" BEFORE
  // navigate() ran, blocking all new-tenant onboarding. Clicking a choice must
  // now record the choice AND navigate to the matching onboarding route.
  it('navigates to standalone onboarding when the standalone card is clicked', () => {
    const { getAllByRole } = wrap(<Setup />);
    const cards = getAllByRole('button');
    expect(() => fireEvent.click(cards[0])).not.toThrow();
    expect(mockNavigate).toHaveBeenCalledWith('/onboarding/standalone/school');
  });

  it('navigates to group onboarding when the group card is clicked', () => {
    const { getAllByRole } = wrap(<Setup />);
    const cards = getAllByRole('button');
    expect(() => fireEvent.click(cards[1])).not.toThrow();
    expect(mockNavigate).toHaveBeenCalledWith('/onboarding/group/organization');
  });
});
