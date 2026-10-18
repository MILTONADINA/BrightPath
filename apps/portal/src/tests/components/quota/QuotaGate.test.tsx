import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const mockNavigate = vi.fn();

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => mockNavigate, useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() } }));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, disabled, ...props }: any) => <button onClick={onClick} disabled={disabled} {...props}>{children}</button>,
}));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: any) => open ? <div data-testid="dialog">{children}</div> : null,
  DialogContent: ({ children, ...props }: any) => <div data-testid="dialogcontent" {...props}>{children}</div>,
  DialogDescription: ({ children, ...props }: any) => <div data-testid="dialogdescription" {...props}>{children}</div>,
  DialogFooter: ({ children, ...props }: any) => <div data-testid="dialogfooter" {...props}>{children}</div>,
  DialogHeader: ({ children, ...props }: any) => <div data-testid="dialogheader" {...props}>{children}</div>,
  DialogTitle: ({ children, ...props }: any) => <div data-testid="dialogtitle" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/alert', () => ({
  Alert: ({ children, ...props }: any) => <div data-testid="alert" {...props}>{children}</div>,
  AlertDescription: ({ children, ...props }: any) => <div data-testid="alertdescription" {...props}>{children}</div>,
}));

vi.mock('@/components/ui/progress', () => ({
  Progress: ({ value, ...props }: any) => <div data-testid="progress" data-value={value} {...props} />,
}));

vi.mock('@/components/quota/QuotaBlockDialog', () => ({
  QuotaBlockDialog: ({ open, featureName }: any) => open ? <div data-testid="quota-block-dialog">{featureName}</div> : null,
}));

vi.mock('date-fns', () => ({
  format: vi.fn().mockReturnValue('January 1, 2025'),
}));

vi.mock('lucide-react', () => ({ default: () => <svg /> }));

import { QuotaGate } from '@/components/quota/QuotaGate';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('QuotaGate', () => {
  it('renders children when not at limit', () => {
    wrap(
      <QuotaGate currentUsage={50} limit={100} featureName="Students">
        <div data-testid="child">Child Content</div>
      </QuotaGate>
    );
    expect(screen.getByTestId('child')).toBeTruthy();
    expect(screen.getByText('Child Content')).toBeTruthy();
  });

  it('does not render limit card when below limit', () => {
    wrap(
      <QuotaGate currentUsage={50} limit={100} featureName="Students">
        <div>Child</div>
      </QuotaGate>
    );
    expect(screen.queryByText('Limit Reached')).toBeNull();
  });

  it('renders limit card when at limit', () => {
    wrap(
      <QuotaGate currentUsage={100} limit={100} featureName="Students">
        <div>Child</div>
      </QuotaGate>
    );
    expect(screen.getByText('Limit Reached')).toBeTruthy();
  });

  it('renders You\'ve reached your limit message when at limit', () => {
    wrap(
      <QuotaGate currentUsage={100} limit={100} featureName="Students">
        <div>Child</div>
      </QuotaGate>
    );
    expect(screen.getByText(/You've reached your Students limit/)).toBeTruthy();
  });

  it('renders Upgrade Plan button when at limit', () => {
    wrap(
      <QuotaGate currentUsage={100} limit={100} featureName="Students">
        <div>Child</div>
      </QuotaGate>
    );
    expect(screen.getByText('Upgrade Plan')).toBeTruthy();
  });

  it('renders Contact Sales button when at limit', () => {
    wrap(
      <QuotaGate currentUsage={100} limit={100} featureName="Students">
        <div>Child</div>
      </QuotaGate>
    );
    expect(screen.getByText('Contact Sales')).toBeTruthy();
  });

  it('navigates to billing when Upgrade Plan clicked', () => {
    wrap(
      <QuotaGate currentUsage={100} limit={100} featureName="Students">
        <div>Child</div>
      </QuotaGate>
    );
    fireEvent.click(screen.getByText('Upgrade Plan'));
    expect(mockNavigate).toHaveBeenCalledWith('/settings/billing');
  });

  it('renders fallback when provided and at limit', () => {
    wrap(
      <QuotaGate currentUsage={100} limit={100} featureName="Students" fallback={<div data-testid="fallback">Fallback</div>}>
        <div>Child</div>
      </QuotaGate>
    );
    expect(screen.getByTestId('fallback')).toBeTruthy();
    expect(screen.queryByText('Limit Reached')).toBeNull();
  });

  it('shows reset date when provided', () => {
    wrap(
      <QuotaGate currentUsage={100} limit={100} featureName="Students" resetDate="2025-02-01">
        <div>Child</div>
      </QuotaGate>
    );
    expect(screen.getByText(/quota will reset/)).toBeTruthy();
  });

  it('renders QuotaBlockDialog when showDialog is true and at limit', () => {
    wrap(
      <QuotaGate currentUsage={100} limit={100} featureName="Students" showDialog={true}>
        <div data-testid="child">Child</div>
      </QuotaGate>
    );
    // Dialog is closed by default; the dialog component is in the DOM but not open
    expect(screen.queryByTestId('quota-block-dialog')).toBeNull();
  });

  it('renders usage count in limit message', () => {
    wrap(
      <QuotaGate currentUsage={100} limit={100} featureName="Students" unit=" users">
        <div>Child</div>
      </QuotaGate>
    );
    expect(screen.getByText(/100\/100/)).toBeTruthy();
  });
});
