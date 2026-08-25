import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

const boardingState = vi.hoisted(() => ({
  dormitories: [{
    id: 'dorm-tagged', name: 'Nile House', capacity: 10, gender_restriction: 'female',
    dormitory_type: 'female', status: 'active', is_active: true, tenant_id: 't1',
    _count: { bed_allocations: 7 },
  }],
  dialogDormitory: null as Record<string, unknown> | null,
  dormitoriesError: null as Error | null,
  exeatsError: null as Error | null,
}));
vi.mock('@/hooks/useBoarding', () => ({
  useDormitories: () => ({ data: boardingState.dormitories, isLoading: false, error: boardingState.dormitoriesError, refetch: vi.fn() }),
  useExeatRequests: () => ({ data: [], isLoading: false, error: boardingState.exeatsError, refetch: vi.fn() }),
  useApproveExeat: () => ({ mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false }),
  useRejectExeat: () => ({ mutate: vi.fn(), mutateAsync: vi.fn(), isPending: false }),
}));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('lucide-react', async (importOriginal) => {
  const mod = await importOriginal() as Record<string, unknown>;
  const mocked: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(mod)) {
    if (typeof val === 'function' && /^[A-Z]/.test(key)) {
      mocked[key] = (props: any) => <svg data-testid={'icon-' + key.toLowerCase()} {...props} />;
    } else {
      mocked[key] = val;
    }
  }
  return mocked;
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

vi.mock('@/components/shared/LoadingSpinner', () => ({
  LoadingSpinner: ({ children, ...props }: any) => <div data-testid="loadingspinner" {...props}>{children}</div>
}));

vi.mock('@/components/admin/boarding/AddDormitoryDialog', () => ({
  AddDormitoryDialog: (props: any) => {
    boardingState.dialogDormitory = props.dormitory;
    return <div data-testid="AddDormitoryDialog">{props.children || 'AddDormitoryDialog'}</div>;
  }
}));

vi.mock('@/components/admin/boarding/ExeatRequestsSection', () => ({
  ExeatRequestsSection: (props: any) => <div data-testid="ExeatRequestsSection">{props.children || 'ExeatRequestsSection'}</div>
}));

import { K12BoardingTab } from '@/components/admin/boarding/K12BoardingTab';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('K12BoardingTab', () => {
  beforeEach(() => {
    boardingState.dialogDormitory = null;
    boardingState.dormitoriesError = null;
    boardingState.exeatsError = null;
  });

  it('renders K12BoardingTab without crashing', () => {
    const { container } = wrap(<K12BoardingTab />);
    expect(container).toBeTruthy();
  });

  it('uses the server occupied count and gender restriction', () => {
    wrap(<K12BoardingTab />);
    expect(screen.getByText('Nile House')).toBeTruthy();
    expect(screen.getByText('Girls')).toBeTruthy();
    expect(screen.getByText('7/10')).toBeTruthy();
    const occupiedTotals = screen.getAllByText('7');
    expect(occupiedTotals.length).toBeGreaterThan(0);
  });

  it('maps gender_restriction into the edit dialog contract', () => {
    wrap(<K12BoardingTab />);
    fireEvent.click(screen.getByText('Edit'));
    expect(boardingState.dialogDormitory).toBeTruthy();
    expect(boardingState.dialogDormitory?.gender).toBe('female');
  });

  it('renders a read failure instead of fabricated zero boarding statistics', () => {
    boardingState.dormitoriesError = new Error('dormitories unavailable');
    wrap(<K12BoardingTab />);
    expect(screen.getByText('Boarding records unavailable')).toBeInTheDocument();
    expect(screen.queryByText('Total Dormitories')).toBeNull();
  });
});
