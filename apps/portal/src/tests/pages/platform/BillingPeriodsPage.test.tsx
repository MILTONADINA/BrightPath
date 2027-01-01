/** Feature 93 BPR-6: tenant and school are picked, never typed. */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/lib/api/backendApi', () => ({ backendApi: { get: vi.fn() } }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: { id: 'op-1' } }) }));
vi.mock('@/components/DashboardLayout', () => ({
  DashboardLayout: ({ children }: { children: React.ReactNode }) => children,
}));

import { backendApi } from '@/lib/api/backendApi';
import { minorAmount } from '@/lib/api/billing-periods';
import BillingPeriodsPage from '@/pages/platform/billing-periods/BillingPeriodsPage';

const periods = {
  items: [
    {
      id: 'p1',
      invoice_number: 'PRACTICE-ONLY-1',
      practice_only: true,
      starts_at: '2026-01-01T00:00:00.000Z',
      ends_at: '2026-02-01T00:00:00.000Z',
      currency: 'USD',
      amount_minor: '999999999999999',
      learner_count: 51,
    },
  ],
  next_after: null,
};

function answer(url: string) {
  if (url === '/platform/billing-period-choices/tenants')
    return { items: [{ id: 't1', name: 'Acacia' }, { id: 't2', name: 'Baobab' }], next_cursor: null };
  if (url === '/platform/billing-period-choices/tenants/t1/schools')
    return { items: [{ id: 's1', name: 'Acacia Primary' }], next_cursor: null };
  if (url === '/platform/billing-period-choices/tenants/t2/schools')
    return { items: [{ id: 's2', name: 'Baobab High' }], next_cursor: null };
  if (url === '/platform/tenants/t1/schools/s1/billing-periods') return periods;
  throw new Error(`unexpected ${url}`);
}

const pick = async (label: string, option: string) => {
  await waitFor(() => expect(screen.getByLabelText(label)).not.toHaveAttribute('aria-disabled'));
  fireEvent.mouseDown(screen.getByLabelText(label));
  fireEvent.click(within(await screen.findByRole('listbox')).getByText(option));
};

const page = () =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <BillingPeriodsPage />
    </QueryClientProvider>,
  );

describe('billing periods screen', () => {
  beforeEach(() => {
    vi.mocked(backendApi.get).mockImplementation(async (url) => ({ data: answer(url as string) }) as never);
  });

  it('shows the exact stored amount of the picked school, with no text input', async () => {
    page();
    expect(screen.queryByRole('textbox')).toBeNull();
    await pick('Organization', 'Acacia');
    await pick('School', 'Acacia Primary');
    expect(await screen.findByText('PRACTICE-ONLY-1')).toBeInTheDocument();
    expect(screen.getByText(/USD 9,999,999,999,999\.99 for 51 learners/)).toBeInTheDocument();
  });

  it('drops the school and its periods when the organization changes', async () => {
    page();
    await pick('Organization', 'Acacia');
    await pick('School', 'Acacia Primary');
    await screen.findByText('PRACTICE-ONLY-1');
    await pick('Organization', 'Baobab');
    expect(screen.queryByText('PRACTICE-ONLY-1')).toBeNull();
    await waitFor(() => expect(screen.getByLabelText('School')).not.toHaveAttribute('aria-disabled'));
    fireEvent.mouseDown(screen.getByLabelText('School'));
    const options = await screen.findByRole('listbox');
    expect(within(options).queryByText('Acacia Primary')).toBeNull();
    expect(within(options).getByText('Baobab High')).toBeInTheDocument();
  });

  it('formats small amounts exactly', () => {
    expect(minorAmount('KES', '5')).toBe('KES 0.05');
  });
});
