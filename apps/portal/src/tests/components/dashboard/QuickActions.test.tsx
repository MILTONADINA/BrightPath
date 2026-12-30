import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' })
}));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

const caps = vi.hoisted(() => ({ allowed: null as Set<string> | null }));
vi.mock('@/hooks/useCapabilities', () => ({
  useCapabilities: () => ({ canPerformAction: (action: string) => caps.allowed === null || caps.allowed.has(action) })
}));

vi.mock('@/hooks/useToast', () => ({
  toast: vi.fn(),
  useToast: () => ({ toast: vi.fn() })
}));

vi.mock('@/lib/api/classes', () => ({
  fetchClassSections: vi.fn().mockResolvedValue([{ id: 'c1', name: 'Form 1A' }])
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, onClick, ...props }: any) => (
    <button data-testid="button" onClick={onClick} {...props}>{children}</button>
  )
}));

vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children, open }: any) => open ? <div data-testid="dialog">{children}</div> : null,
  DialogContent: ({ children, ...props }: any) => <div data-testid="dialogcontent" {...props}>{children}</div>,
  DialogDescription: ({ children, ...props }: any) => <div data-testid="dialogdescription" {...props}>{children}</div>,
  DialogHeader: ({ children, ...props }: any) => <div data-testid="dialogheader" {...props}>{children}</div>,
  DialogTitle: ({ children, ...props }: any) => <div data-testid="dialogtitle" {...props}>{children}</div>
}));

vi.mock('@/components/ui/select', () => ({
  Select: ({ children, ...props }: any) => <div data-testid="select" {...props}>{children}</div>,
  SelectContent: ({ children, ...props }: any) => <div data-testid="selectcontent" {...props}>{children}</div>,
  SelectItem: ({ children, value, ...props }: any) => <div data-testid="selectitem" data-value={value} {...props}>{children}</div>,
  SelectTrigger: ({ children, ...props }: any) => <div data-testid="selecttrigger" {...props}>{children}</div>,
  SelectValue: ({ ...props }: any) => <div data-testid="selectvalue" {...props} />
}));

import { QuickActions } from '@/components/dashboard/QuickActions';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('QuickActions', () => {
  beforeEach(() => {
    caps.allowed = null;
  });

  it('renders the Quick Actions card title', () => {
    const { getByText } = wrap(<QuickActions />);
    expect(getByText('Quick Actions')).toBeTruthy();
  });

  it('renders available action buttons when user has all capabilities', () => {
    const { getAllByTestId } = wrap(<QuickActions />);
    expect(getAllByTestId('button').length).toBeGreaterThan(0);
  });

  it('renders Add Student action', () => {
    const { getByText } = wrap(<QuickActions />);
    expect(getByText('Add Student')).toBeTruthy();
  });

  it('renders Mark Attendance action', () => {
    const { getByText } = wrap(<QuickActions />);
    expect(getByText('Mark Attendance')).toBeTruthy();
  });

  it('renders "No quick actions available" and no action buttons when no capabilities', () => {
    caps.allowed = new Set();
    const { getByText, queryAllByTestId } = wrap(<QuickActions />);
    expect(getByText('No quick actions available for your role')).toBeInTheDocument();
    expect(queryAllByTestId('button')).toHaveLength(0);
  });

  it('shows only the actions whose capability the user holds', () => {
    caps.allowed = new Set(['record_payments']);
    const { getByText, queryByText } = wrap(<QuickActions />);
    expect(getByText('Record Payment')).toBeInTheDocument();
    expect(queryByText('Add Student')).toBeNull();
    expect(queryByText('Mark Attendance')).toBeNull();
    expect(queryByText('No quick actions available for your role')).toBeNull();
  });
});
