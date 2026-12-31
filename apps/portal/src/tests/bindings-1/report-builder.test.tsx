/** Feature 52 FR-021: custom report load retry by keyboard; 401 and 403 are access refusals. */
import { type ReactNode } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'jest-axe';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), delete: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: api }));
vi.mock('@/lib/backend-api', () => ({ backendApi: api }));
vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: api }));
vi.mock('@/hooks/useToast', () => ({ useToast: () => ({ toast: vi.fn() }) }));
vi.mock('@/components/DashboardLayout', () => ({
  DashboardLayout: ({ children }: { children: ReactNode }) => <main>{children}</main>,
}));

import CustomReportBuilder from '@/pages/platform/CustomReportBuilder';

const clients: QueryClient[] = [];
function mount() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  clients.push(client);
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <CustomReportBuilder />
      </MemoryRouter>
    </QueryClientProvider>
  );
}
const failure = (status: number) => Object.assign(new Error('refused'), { response: { status } });

beforeEach(() => vi.resetAllMocks());
afterEach(() => {
  cleanup();
  clients.splice(0).forEach((client) => client.clear());
});

describe('AC5 custom report builder load states', () => {
  it('AC5 names its loading indicator', () => {
    api.get.mockReturnValue(new Promise(() => {}));
    mount();
    expect(screen.getByRole('progressbar', { name: 'Loading custom reports' })).toBeInTheDocument();
  });

  it('AC5 retries a failed load from the keyboard', async () => {
    const user = userEvent.setup();
    api.get.mockRejectedValueOnce(failure(500)).mockResolvedValue({ data: { items: [], next_cursor: null } });
    const { container } = mount();
    expect(await screen.findByRole('alert')).toHaveTextContent('Failed to load');
    expect((await axe(container)).violations).toEqual([]);
    await user.tab();
    expect(screen.getByRole('button', { name: 'Retry' })).toHaveFocus();
    await user.keyboard('{Enter}');
    expect(await screen.findByText('Saved Reports')).toBeVisible();
    await waitFor(() => expect(api.get).toHaveBeenCalledTimes(2));
    expect(api.get).toHaveBeenLastCalledWith('/platform/custom-reports', { params: { limit: 100 } });
  });

  it.each([
    [401, 'You are not signed in'],
    [403, 'You do not have access'],
  ])('AC5 words a %i answer as an access refusal with no retry', async (status, title) => {
    api.get.mockRejectedValue(failure(status));
    const { container } = mount();
    expect(await screen.findByRole('alert')).toHaveTextContent(title);
    expect(screen.queryByText(/failed to load/i)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /retry/i })).not.toBeInTheDocument();
    expect(screen.queryByText('Saved Reports')).not.toBeInTheDocument();
    expect((await axe(container)).violations).toEqual([]);
  });
});
