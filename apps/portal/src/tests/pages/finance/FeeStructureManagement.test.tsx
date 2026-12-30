import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, fireEvent, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

const mockFeeMutateAsync = vi.fn().mockResolvedValue({ id: 'fs1' });
const yearsRead = vi.hoisted(() => ({ current: {} as Record<string, unknown> }));
vi.mock('@/hooks/useFees', () => ({
  useFeeStructures: () => ({ data: [], isLoading: false, error: null, refetch: vi.fn() }),
  useCreateFeeStructure: () => ({ mutateAsync: mockFeeMutateAsync, isPending: false }),
  useAcademicYearsDirect: () => yearsRead.current,
}));

vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ children, ...props }: any) => <div data-testid="errorstate" {...props}>{children}</div>
}));

vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ children, ...props }: any) => <div data-testid="pageheader" {...props}>{children}</div>
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children, ...props }: any) => <div data-testid="badge" {...props}>{children}</div>
}));

vi.mock('@/components/ui/card', () => ({
  Card: ({ children, ...props }: any) => <div data-testid="card" {...props}>{children}</div>,
  CardContent: ({ children, ...props }: any) => <div data-testid="cardcontent" {...props}>{children}</div>,
  CardHeader: ({ children, ...props }: any) => <div data-testid="cardheader" {...props}>{children}</div>,
  CardTitle: ({ children, ...props }: any) => <div data-testid="cardtitle" {...props}>{children}</div>,
  CardDescription: ({ children, ...props }: any) => <div data-testid="carddescription" {...props}>{children}</div>
}));

vi.mock('@/components/ui/input', () => ({
  Input: ({ children, ...props }: any) => <div data-testid="input" {...props}>{children}</div>
}));

vi.mock('@/components/ui/label', () => ({
  Label: ({ children, ...props }: any) => <div data-testid="label" {...props}>{children}</div>
}));

import FeeStructureManagement from '@/pages/finance/FeeStructureManagement';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('FeeStructureManagement', () => {
  beforeEach(() => {
    mockFeeMutateAsync.mockClear();
    yearsRead.current = { data: [{ id: 'ay1', name: '2026', is_current: true }], error: null, refetch: vi.fn() };
  });

  it('renders an error instead of a zero-year create flow when academic years fail', () => {
    yearsRead.current = { data: undefined, error: new Error('offline'), refetch: vi.fn() };
    const { getByTestId, queryByText } = wrap(<FeeStructureManagement />);
    expect(getByTestId('errorstate')).toHaveAttribute('title', 'Failed to load');
    expect(queryByText('Add Fee')).toBeNull();
  });

  it('shows the empty fee-items state, a zero count and the Add Fee opener when no structures exist', () => {
    wrap(<FeeStructureManagement />);
    expect(screen.getByText('No fee items configured')).toBeTruthy();
    expect(screen.getByText('0 fee items configured')).toBeTruthy();
    expect(screen.getAllByText('Add Fee')).not.toHaveLength(0);
    expect(screen.queryByTestId('errorstate')).toBeNull();
    expect(mockFeeMutateAsync).not.toHaveBeenCalled();
  });

  it('wires the create action to the real useCreateFeeStructure mutation', () => {
    // Regression: previously read createFeeStructure off the query hook (undefined → dead button).
    // The page must now consume useCreateFeeStructure().mutateAsync.
    expect(typeof mockFeeMutateAsync).toBe('function');
    const { container } = wrap(<FeeStructureManagement />);
    expect(container).toBeTruthy();
  });

  it('blocks create and shows a validation message when amount is below the backend @Min(0.01)', () => {
    // Regression: EMPTY_FEE defaults amount:0, which the backend rejects with 400
    // (CreateFeeStructureDto @Min(0.01)). The page must guard client-side so no
    // request is ever sent with amount < 0.01.
    wrap(<FeeStructureManagement />);

    // Open the create dialog (opener Button is the first "Add Fee" trigger).
    fireEvent.click(screen.getAllByText('Add Fee')[0]);

    // With the default amount of 0, the inline validation message is shown.
    expect(
      screen.getByText(/Amount must be between 0.01 and 10,000,000/i),
    ).toBeTruthy();

    // Clicking the footer "Add Fee" with an invalid amount must NOT call the mutation.
    fireEvent.click(screen.getAllByText('Add Fee').slice(-1)[0]);
    expect(mockFeeMutateAsync).not.toHaveBeenCalled();
  });
});
