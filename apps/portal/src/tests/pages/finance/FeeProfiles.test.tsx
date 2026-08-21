import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn(), useParams: () => ({}), useSearchParams: () => [new URLSearchParams(), vi.fn()], useLocation: () => ({ pathname: '/', search: '', hash: '', state: null, key: 'default' }) };
});

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1', full_name: 'Test User' }, roles: [{ role: 'admin' }], hasRole: () => true, isLoading: false, user: { id: 'u1' }, tenantId: 't1', getCurrentTenantId: () => 't1' }) }));

vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

vi.mock('@/hooks/useToast', () => ({ useToast: () => ({ toast: vi.fn() }) }));

const mutate = vi.fn();
vi.mock('@/hooks/useFees', () => ({
  useFeeStructures: () => ({
    data: [{
      id: 'fee-1', name: 'Tuition', amount: 15000, category: 'tuition',
      billing_frequency: 'per_term', academic_year_id: 'ay-1', is_active: true,
      is_mandatory: true,
    }],
    isLoading: false,
  }),
  useFeeStats: () => ({ data: { currency: 'NGN' } }),
  useAcademicYearsDirect: () => ({ data: [{ id: 'ay-1', name: '2026', is_current: true }] }),
  useCreateFeeStructure: () => ({ mutate, isPending: false }),
  useUpdateFeeStructure: () => ({ mutate, isPending: false }),
  useDeleteFeeStructure: () => ({ mutate, isPending: false }),
}));

vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <div data-testid="button" {...props}>{children}</div>
}));

vi.mock('@/components/shared/ConfirmDialog', () => ({
  ConfirmDialog: ({ children, ...props }: any) => <div data-testid="confirmdialog" {...props}>{children}</div>
}));

import FeeProfiles from '@/pages/finance/FeeProfiles';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) => render(
  <QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>
);

describe('FeeProfiles', () => {
  it('wires the tenant aggregate currency into the routed fee table', () => {
    wrap(<FeeProfiles />);
    expect(screen.getByText('₦ 15,000')).toBeInTheDocument();
  });
});
