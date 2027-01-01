// features/feature-48 SL-5 (BP-FUND-ALLOCATION-SETTLEMENT-LIST-001): on the
// routed page /alumni/donations the allocator picks a settlement and a fund from
// lists, and the chosen settlement is what is sent. No id is typed. A failed
// read is never shown as "none".
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, within, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { domainError, ORG_ID, setOnline } from './alumni-oec-test-helpers';

const get = vi.fn();
const post = vi.fn();
vi.mock('@/lib/api/backendApi', () => ({
  backendApi: { get: (...args: unknown[]) => get(...args), post: (...args: unknown[]) => post(...args) },
}));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ getCurrentOrganizationId: () => ORG_ID, getCurrentTenantId: () => 't1' }) }));
vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));
vi.mock('@/pages/alumni/capabilities', () => ({ useAlumniOnboardingCapabilities: () => new Set(['finance.fund.allocate']) }));
vi.mock('@/pages/alumni/contributions/ContributionFamilyTabs', () => ({ ContributionFamilyTabs: () => null }));

import AlumniDonations from '@/pages/alumni/AlumniDonations';

const SETTLEMENTS = '/finance/fund-allocations/settlements';
const option = (over: Record<string, unknown> = {}) => ({
  settlement_id: 's-1',
  contribution_family_id: 'cf-1',
  receipt_number: 'RCP-1',
  payment_date: '2026-12-01',
  currency: 'KES',
  settled_minor: '100000',
  remaining_minor: '60000',
  blocked: null,
  ...over,
});
const fund = (over: Record<string, unknown> = {}) => ({
  id: 'f-1', purpose_ref: 'Library books', currency: 'KES', status: 'ACTIVE', version: 3, ...over,
});

function reads(settlements: unknown, funds: unknown = { data: [fund(), fund({ id: 'f-2', purpose_ref: 'Draft fund', status: 'DRAFT' })], next_cursor: null }) {
  get.mockImplementation(async (url: string, config: { params: { after?: string } }) => {
    const answer = url === SETTLEMENTS ? settlements : funds;
    const value = typeof answer === 'function' ? (answer as (after?: string) => unknown)(config.params.after) : answer;
    if (value instanceof Error) throw value;
    return { data: value };
  });
}

function open() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={['/alumni/donations']}>
        <AlumniDonations />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  fireEvent.click(screen.getByRole('button', { name: /allocate to restricted fund/i }));
  return within(screen.getByRole('dialog'));
}

const pick = async (name: RegExp) => fireEvent.mouseDown(await screen.findByRole('combobox', { name }));

describe('SL-5 the entry offers the settlements and funds to pick from', () => {
  beforeEach(() => {
    get.mockReset();
    post.mockReset();
    setOnline(true);
  });

  it('sends the picked settlement and fund, reading both for this school', async () => {
    reads(() => ({ data: [option({ remaining_minor: post.mock.calls.length ? '19990' : '60000' })], next_cursor: null }));
    post.mockResolvedValue({ data: { id: 'a-1', fund_id: 'f-1', corrects_id: null, currency: 'KES', amount_minor: '40000', created_at: '2026-12-31T00:00:00Z' } });
    const dialog = open();
    await pick(/settled donation/i);
    fireEvent.click(within(await screen.findByRole('listbox')).getByText(/RCP-1.*600\.00 KES unallocated/));
    expect(dialog.queryByRole('textbox', { name: /id/i })).not.toBeInTheDocument();
    await pick(/restricted fund and purpose/i);
    const funds = within(await screen.findByRole('listbox'));
    expect(funds.queryByText(/Draft fund/)).not.toBeInTheDocument();
    fireEvent.click(funds.getByText(/Library books/));
    fireEvent.change(screen.getByLabelText(/Amount \(KES\)/), { target: { value: '400.00' } });
    fireEvent.click(screen.getByRole('button', { name: /^allocate$/i }));
    expect(await screen.findByText(/400\.00 KES allocated to Library books/)).toBeInTheDocument();
    expect(await screen.findByText(/199\.90 KES unallocated/)).toBeInTheDocument();
    expect(post.mock.calls[0][1]).toMatchObject({
      organization_id: ORG_ID, settlement_id: 's-1', contribution_family_id: 'cf-1',
      fund_id: 'f-1', fund_version: '3', purpose_ref: 'Library books', currency: 'KES', amount_minor: '40000',
    });
    expect(get.mock.calls.map(([url, config]) => [url, config.params.organization_id])).toEqual(
      expect.arrayContaining([[SETTLEMENTS, ORG_ID], ['/finance/restricted-funds', ORG_ID]]),
    );
  });

  it('shows a TND settlement as not allocatable, with the reason in words', async () => {
    reads({ data: [option({ currency: 'TND', settled_minor: null, remaining_minor: null, blocked: 'FINANCE.AMOUNT.NOT_REPRESENTABLE' })], next_cursor: null });
    const dialog = open();
    expect(await dialog.findByText(/Amounts in TND or LYD cannot be allocated yet/)).toBeInTheDocument();
    await pick(/settled donation/i);
    expect(within(await screen.findByRole('listbox')).getByRole('option', { name: /RCP-1.*TND/ })).toHaveAttribute('aria-disabled', 'true');
  });

  it('loads the next page when a page holds nothing to pick', async () => {
    reads((after?: string) => (after ? { data: [option()], next_cursor: null } : { data: [], next_cursor: 'k-1' }));
    const dialog = open();
    fireEvent.click(await dialog.findByRole('button', { name: /load more/i }));
    await pick(/settled donation/i);
    expect(within(await screen.findByRole('listbox')).getByText(/RCP-1/)).toBeInTheDocument();
  });

  it('says none only when the read answered none', async () => {
    reads({ data: [], next_cursor: null });
    const dialog = open();
    expect(await dialog.findByText('No settled donation has an unallocated amount.')).toBeInTheDocument();
  });

  it.each(['settlements', 'funds'])('a failed %s read is an error with a retry, never "none"', async (which) => {
    const failure = domainError(500, null);
    if (which === 'settlements') reads(failure);
    else reads({ data: [option()], next_cursor: null }, failure);
    const dialog = open();
    expect(await dialog.findByRole('alert')).toHaveTextContent('Could not load. Try again.');
    expect(dialog.queryByText(/No settled donation|No approved restricted fund/)).not.toBeInTheDocument();
    reads({ data: [option()], next_cursor: null });
    fireEvent.click(dialog.getByRole('button', { name: /retry/i }));
    await waitFor(() => expect(dialog.queryByRole('alert')).not.toBeInTheDocument());
  });

  it('says the release does not offer it', async () => {
    reads(domainError(404, 'RELEASE.OPERATION.DISABLED'));
    const dialog = open();
    expect(await dialog.findByText("This is not available in your school's release.")).toBeInTheDocument();
    expect(dialog.queryByRole('button', { name: /retry/i })).not.toBeInTheDocument();
  });
});
