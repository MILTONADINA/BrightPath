import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import WithdrawLearnerPage from '@/pages/enrolment-exit/WithdrawLearnerPage';
import ReversalsPage from '@/pages/finance/collection/ReversalsPage';
import { mountGuarded } from '../unsaved-input/guard-test-helper';
import { expectFocusNotSuppressed, reachedByTab, wcagAxe } from './g56-helpers';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: api }));
vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: api }));
// The route body is real; shared navigation/layout is a separate accessibility boundary.
vi.mock('@/components/DashboardLayout', () => ({ DashboardLayout: ({ children }: { children: ReactNode }) => children }));
vi.mock('@/hooks/useTenantConfig', () => ({ useTenantConfig: () => ({
  config: { locale: { timezone: 'Africa/Nairobi' } }, isLoading: false,
}) }));
vi.mock('@/hooks/useOffline', () => ({ useNetworkStatus: () => ({ isOnline: true }) }));

beforeEach(() => {
  api.get.mockReset().mockImplementation((path: string) => path.includes('/enrollments/')
    ? Promise.reject({ response: { status: 404, data: { error: { code: 'PERSISTENCE.RESOURCE.NOT_FOUND' } } } })
    : Promise.resolve({ data: { data: [], complete: true, next_cursor: null } }));
});

describe('withdrawal and reversal screen accessibility', () => {
  it('/academic/enrollments/:enrolmentId/withdraw populated route body', async () => {
    const { container } = mountGuarded(<WithdrawLearnerPage />,
      '/academic/enrollments/:enrolmentId/withdraw',
      '/academic/enrollments/10000000-0000-4000-8000-000000000001/withdraw');
    const input = await screen.findByLabelText('Reason details (optional)');
    expect(await wcagAxe(container)).toHaveNoViolations();
    expect(await reachedByTab(input)).toBe(true);
    expectFocusNotSuppressed(input);
  });

  it('/finance/collection/reversals form and empty queue', async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const { container } = mountGuarded(<QueryClientProvider client={client}><ReversalsPage /></QueryClientProvider>);
    expect(await screen.findByText('No reversals waiting')).toBeInTheDocument();
    expect(await wcagAxe(container)).toHaveNoViolations();
    const input = screen.getByLabelText(/^Reason/);
    expect(await reachedByTab(input)).toBe(true);
    expectFocusNotSuppressed(input);
  });
});
