// features/feature-48 SL-8 and AO-7: an unknown allocation outcome survives the
// picker and the dialog, so one decision is sent with one intent; an
// unconfirmed second factor saves nothing.
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, within, waitFor, waitForElementToBeRemoved } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { domainError, networkError, ORG_ID, setOnline } from './alumni-oec-test-helpers';

const get = vi.fn();
const post = vi.fn();
vi.mock('@/lib/api/backendApi', () => ({
  backendApi: { get: (...args: unknown[]) => get(...args), post: (...args: unknown[]) => post(...args) },
}));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ getCurrentOrganizationId: () => ORG_ID, getCurrentTenantId: () => 't1' }) }));
vi.mock('@/pages/alumni/capabilities', () => ({ useAlumniOnboardingCapabilities: () => new Set(['finance.fund.allocate']) }));
vi.mock('@/pages/alumni/contributions/ContributionFamilyTabs', () => ({ ContributionFamilyTabs: () => null }));

import AlumniDonations from '@/pages/alumni/AlumniDonations';
import { subscribeStepUpRequired } from '@/lib/api/step-up-signal';

const option = (n: number) => ({
  settlement_id: `s-${n}`, contribution_family_id: `cf-${n}`, receipt_number: `RCP-${n}`,
  payment_date: '2026-12-01', currency: 'KES', settled_minor: '100000', remaining_minor: '60000', blocked: null,
});
const fund = { id: 'f-1', purpose_ref: 'Library books', currency: 'KES', status: 'ACTIVE', version: 3 };
const recorded = { data: { id: 'a-1', fund_id: 'f-1', corrects_id: null, currency: 'KES', amount_minor: '40000', created_at: '2026-12-31T00:00:00Z' } };

const openButton = () => screen.getByRole('button', { name: /allocate to restricted fund/i });

async function fillAndSubmit() {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={['/alumni/donations']}>
        <AlumniDonations />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  fireEvent.click(openButton());
  fireEvent.mouseDown(await screen.findByRole('combobox', { name: /settled donation/i }));
  fireEvent.click(within(await screen.findByRole('listbox')).getByText(/RCP-1/));
  fireEvent.mouseDown(await screen.findByRole('combobox', { name: /restricted fund and purpose/i }));
  fireEvent.click(within(await screen.findByRole('listbox')).getByText(/Library books/));
  fireEvent.change(screen.getByLabelText(/Amount \(KES\)/), { target: { value: '400.00' } });
  fireEvent.click(screen.getByRole('button', { name: /^allocate$/i }));
}

describe('SL-8 an unknown outcome is not dropped', () => {
  beforeEach(() => {
    get.mockReset();
    post.mockReset();
    setOnline(true);
    get.mockImplementation(async (url: string) => ({
      data: url.endsWith('settlements')
        ? { data: [option(1), option(2)], next_cursor: null }
        : { data: [fund], next_cursor: null },
    }));
  });

  it('keeps the first identity after disconnect and indeterminate conflicts', async () => {
    post.mockImplementationOnce(async () => { setOnline(false); throw networkError(); })
      .mockRejectedValueOnce(domainError(409, 'IDEMPOTENCY.OUTCOME.INDETERMINATE'))
      .mockRejectedValueOnce(domainError(409, 'IDEMPOTENCY_OUTCOME_INDETERMINATE'))
      .mockResolvedValueOnce(recorded);
    await fillAndSubmit();
    expect(await screen.findByText('Outcome unknown')).toBeInTheDocument();
    setOnline(true);
    for (let i = 1; i <= 3; i++) {
      fireEvent.click(await screen.findByRole('button', { name: /check status/i }));
      await waitFor(() => expect(post.mock.calls[i]).toEqual(post.mock.calls[0]));
    }
    expect(await screen.findByText(/allocated to Library books/)).toBeInTheDocument();
  });

  it('locks the picker, and reopening the dialog keeps the same intent', async () => {
    post.mockRejectedValueOnce(networkError()).mockResolvedValueOnce(recorded);
    await fillAndSubmit();
    expect(await screen.findByText('Outcome unknown')).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: /settled donation/i })).toHaveAttribute('aria-disabled', 'true');
    fireEvent.click(screen.getByRole('button', { name: /^close$/i }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    fireEvent.click(openButton());
    fireEvent.click(await screen.findByRole('button', { name: /check status/i }));
    expect(await screen.findByText(/400\.00 KES allocated to Library books/)).toBeInTheDocument();
    expect(post).toHaveBeenCalledTimes(2);
    expect(post.mock.calls[1][1]).toEqual(post.mock.calls[0][1]);
    expect(post.mock.calls[1][2]).toEqual(post.mock.calls[0][2]);
  });

  it('starts afresh on reopening once the outcome is known', async () => {
    post.mockResolvedValue(recorded);
    await fillAndSubmit();
    expect(await screen.findByText(/allocated to Library books/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /^close$/i }));
    await waitForElementToBeRemoved(() => screen.queryByRole('dialog'));
    fireEvent.click(openButton());
    expect(await screen.findByRole('combobox', { name: /settled donation/i })).not.toHaveAttribute('aria-disabled');
    expect(screen.queryByText(/allocated to Library books/)).not.toBeInTheDocument();
  });

  it('an unconfirmed second factor says nothing was saved and raises no second request for it', async () => {
    const asked = vi.fn();
    const stop = subscribeStepUpRequired(asked);
    post.mockRejectedValueOnce(domainError(403, 'SECURITY.STEP_UP.REQUIRED'));
    await fillAndSubmit();
    expect(await screen.findByText(/Confirm your second factor/)).toHaveTextContent('Nothing was saved.');
    // The shared transport has already asked once (INV-AUTHZ-610).
    expect(asked).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: /^allocate$/i })).toBeEnabled();
    post.mockResolvedValueOnce(recorded);
    fireEvent.click(screen.getByRole('button', { name: /^allocate$/i }));
    expect(await screen.findByText(/allocated to Library books/)).toBeInTheDocument();
    expect(post).toHaveBeenCalledTimes(2);
    expect(post.mock.calls[1]).toEqual(post.mock.calls[0]);
    stop();
  });
});
