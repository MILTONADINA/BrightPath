// FR-005 / FR-006 / US-48.3 mounting: the "Allocate to restricted fund" action
// renders on the routed staff page /alumni/donations (AlumniDonations,
// routes/shared.routes.tsx) only when 'finance.fund.allocate' is held, and is
// absent by default. The settlement is picked from the server's list
// (US-48.3.settlement-pick): a donation row is never passed as a settlement.
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ORG_ID, setOnline } from './alumni-oec-test-helpers';

const post = vi.fn();
// Both reads of the dialog answer an empty page.
const get = vi.hoisted(() => async (url: string) => ({ data: { data: [], next_cursor: null, url } }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { get, post: (...args: unknown[]) => post(...args) } }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ getCurrentOrganizationId: () => ORG_ID, getCurrentTenantId: () => 't1' }) }));
vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() } }));

const ok = (data: unknown) => ({ data, isLoading: false, error: null, refetch: vi.fn() });
const donation = { id: 'd-1', donor_name: 'Amina O.', amount: '2500.00', currency: 'KES', donation_type: 'cash', donation_date: '2026-11-01' };
vi.mock('@/hooks/queries/useDocumentsAlumni', () => ({
  useAlumni: () => ok([]),
  useAlumniDonations: () => ok([donation]),
  useAlumniDonationStats: () => ok({ totalDonations: 1, totalAmount: '2500.00', currency: 'KES' }),
}));
vi.mock('@/hooks/useAlumni', () => ({ useAlumniStats: () => ok({ activeAlumni: 3 }) }));

let held: ReadonlySet<string> = new Set();
vi.mock('@/pages/alumni/capabilities', () => ({ useAlumniOnboardingCapabilities: () => held }));

import AlumniDonations from '@/pages/alumni/AlumniDonations';

function renderRoutedPage() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={['/alumni/donations']}>
        <AlumniDonations />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('FR-005 / FR-006 / US-48.3 fund allocation dialog is mounted on /alumni/donations', () => {
  beforeEach(() => {
    post.mockReset();
    held = new Set();
    setOnline(true);
  });

  it('shows the action when finance.fund.allocate is held and opens with nothing to allocate', async () => {
    held = new Set(['finance.fund.allocate']);
    renderRoutedPage();
    fireEvent.click(screen.getByRole('button', { name: /allocate to restricted fund/i }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByRole('heading', { name: /allocate to a restricted fund/i })).toBeInTheDocument();
    expect(await within(dialog).findByText('No settled donation has an unallocated amount.')).toBeInTheDocument();
    // The donation amount is a recorded gift, not a settlement: never offered for allocation.
    expect(within(dialog).queryByText(/2500/)).not.toBeInTheDocument();
    expect(within(dialog).queryByRole('button', { name: /^allocate$/i })).not.toBeInTheDocument();
    expect(post).not.toHaveBeenCalled();
  });

  it('closing the dialog returns to the page without any write', async () => {
    held = new Set(['finance.fund.allocate']);
    renderRoutedPage();
    fireEvent.click(screen.getByRole('button', { name: /allocate to restricted fund/i }));
    const dialog = await screen.findByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: /close/i }));
    expect(post).not.toHaveBeenCalled();
  });

  it('is absent by default (no capability resolved)', () => {
    renderRoutedPage();
    // The page header proves the routed page is the host (feature 44 replaced
    // the legacy donation table; US-44.1/FR-002: no summed donor rows).
    expect(screen.getByRole('heading', { name: /alumni contributions/i })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /allocate to restricted fund/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('a correction capability alone does not mount the allocate action', () => {
    held = new Set(['finance.fund.correct', 'alumni.invite']);
    renderRoutedPage();
    expect(screen.queryByRole('button', { name: /allocate to restricted fund/i })).not.toBeInTheDocument();
  });
});
