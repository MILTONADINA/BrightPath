/**
 * PB-16 (feature 83 FR-019): the performance screen reads the published
 * database size, with every state rendered and reachable by keyboard.
 */
import { type ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'jest-axe';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const get = vi.hoisted(() => vi.fn());
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { get } }));
vi.mock('@/components/DashboardLayout', () => ({
  DashboardLayout: ({ children }: { children: ReactNode }) => <main>{children}</main>,
}));

import PerformanceMetricsDashboard from '@/pages/platform/PerformanceMetricsDashboard';

const clients: QueryClient[] = [];
function mount() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  clients.push(client);
  return render(
    <QueryClientProvider client={client}>
      <PerformanceMetricsDashboard />
    </QueryClientProvider>
  );
}
const served = (databaseSize: string) => ({
  data: { databaseSize, timestamp: '2026-12-22T00:00:00.000Z' },
});

beforeEach(() => {
  get.mockReset();
});
afterEach(() => {
  cleanup();
  clients.splice(0).forEach((client) => client.clear());
});

describe('PB-16 database size on the performance screen', () => {
  it('PB-16 shows the served size from the published operation', async () => {
    get.mockResolvedValue(served('42 MB'));
    const { container } = mount();
    expect(await screen.findByText('42 MB')).toBeInTheDocument();
    expect(get).toHaveBeenCalledExactlyOnceWith('/analytics/performance/metrics', {
      params: { tenantId: undefined },
    });
    expect(screen.getByText('Telemetry unavailable')).toBeInTheDocument();
    expect((await axe(container)).violations).toEqual([]);
  });

  it('PB-16 shows loading and no size while the read is pending', async () => {
    get.mockReturnValue(new Promise(() => {}));
    mount();
    expect(
      await screen.findByRole('progressbar', { name: 'Loading database size' })
    ).toBeInTheDocument();
    expect(screen.queryByText(/\d+ [kMG]B/)).not.toBeInTheDocument();
  });

  it('PB-16 says not measured when the server answers unknown', async () => {
    get.mockResolvedValue(served('unknown'));
    mount();
    expect(await screen.findByText('The server did not measure the database size.')).toBeVisible();
    expect(screen.queryByText('unknown')).not.toBeInTheDocument();
  });

  it.each([
    [401, 'Your session has ended. Sign in again to see the database size.'],
    [403, 'Your account is not allowed to see the database size.'],
    [500, 'The database size could not be loaded.'],
  ])('PB-16 states a %i failure and retries from the keyboard', async (status, message) => {
    const user = userEvent.setup();
    get.mockRejectedValueOnce(Object.assign(new Error('x'), { response: { status } }));
    get.mockResolvedValue(served('7 MB'));
    const { container } = mount();
    expect(await screen.findByText(message)).toBeVisible();
    expect(screen.queryByText('7 MB')).not.toBeInTheDocument();
    expect((await axe(container)).violations).toEqual([]);
    await user.tab();
    expect(screen.getByRole('button', { name: 'Retry' })).toHaveFocus();
    await user.keyboard('{Enter}');
    expect(await screen.findByText('7 MB')).toBeInTheDocument();
  });
});
