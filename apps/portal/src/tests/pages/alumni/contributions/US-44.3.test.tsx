/**
 * US-44.3 - Monetary contributions come only from the finance ledger (portal).
 * Spec: features/feature-44-alumni-contribution-model.md, Gherkin US-44.3
 * (AC BP-BLUEPRINT-0697-AC-001) and Screen Requirements "Unproved money
 * claim": a legacy typed amount renders "Unverified (no settlement)" with an
 * attach-settlement action, adds nothing to totals, and money rows cite the
 * finance settlement. No total is summed across currencies or families.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import AlumniDonations from '@/pages/alumni/AlumniDonations';
import {
  ALUMNUS_ID,
  RELATIONSHIP_ID,
  SETTLEMENT_ID,
  httpError,
  makeItem,
  renderWithQuery,
} from './contribution-test-utils';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));

vi.mock('@/lib/api/backendApi', () => ({ backendApi: api }));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ hasAnyRole: (roles: string[]) => roles.includes('principal') }),
}));
vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => true }));
vi.mock('@/hooks/queries/useDocumentsAlumni', () => ({
  useAlumni: () => ({ data: [{ id: ALUMNUS_ID, full_name: 'Kofi Mensah' }] }),
}));
vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ title }: { title: string }) => <h1>{title}</h1>,
}));

const settled = makeItem({
  id: 'bbbbbbbb-0000-4000-8000-000000000001',
  family: 'finance',
  state: 'RECEIVED_SETTLED',
  finance_settlement_id: SETTLEMENT_ID,
  instants: { offer_at: null, receipt_at: null, acceptance_at: null, allocation_at: null, service_completed_at: null },
});
const legacy = makeItem({
  id: 'bbbbbbbb-0000-4000-8000-000000000002',
  family: 'LEGACY_UNVERIFIED',
  state: 'LEGACY_UNVERIFIED',
  relationship_version_id: RELATIONSHIP_ID,
});
const legacyNoRelationship = makeItem({
  id: 'bbbbbbbb-0000-4000-8000-000000000003',
  family: 'LEGACY_UNVERIFIED',
  state: 'LEGACY_UNVERIFIED',
  relationship_version_id: null,
});

beforeEach(() => {
  api.get.mockReset();
  api.post.mockReset();
  api.get.mockImplementation((_url: string, config?: { params?: { family?: string } }) => {
    const family = config?.params?.family;
    if (family === 'finance') return Promise.resolve({ data: { items: [settled], next_cursor: null } });
    if (family === 'LEGACY_UNVERIFIED') {
      return Promise.resolve({ data: { items: [legacy, legacyNoRelationship], next_cursor: null } });
    }
    return Promise.resolve({ data: { items: [], next_cursor: null } });
  });
});

describe('US-44.3 money only from the finance ledger', () => {
  it('shows no donation total, average or typed amount on the page', async () => {
    renderWithQuery(<AlumniDonations />);
    await screen.findByTestId('money-settled');
    expect(screen.queryByText(/Total Donations/i)).toBeNull();
    expect(screen.queryByText(/Average Donation/i)).toBeNull();
    expect(screen.queryByText(/5,?000/)).toBeNull();
  });

  it('cites the finance settlement on a settled money row, without a typed figure', async () => {
    renderWithQuery(<AlumniDonations />);
    const cell = await screen.findByTestId('money-settled');
    expect(cell).toHaveTextContent(`From settlement ${SETTLEMENT_ID}`);
    expect(cell).toHaveTextContent('Settled');
  });

  it('renders a legacy claim as Unverified (no settlement) with an attach action', async () => {
    renderWithQuery(<AlumniDonations />);
    const unverified = await screen.findAllByTestId('money-unverified');
    expect(unverified).toHaveLength(2);
    expect(unverified[0]).toHaveTextContent('Unverified (no settlement). Link a settlement to count this.');
    expect(screen.getAllByRole('button', { name: 'Attach settlement' })).toHaveLength(1);
    expect(screen.getByText(/A settlement can be attached once this alumnus has a verified relationship/)).toBeInTheDocument();
  });

  it('attaches a settlement through finance-links with no amount field', async () => {
    api.post.mockResolvedValue({ data: { id: 'f1', family: 'finance', state: 'RECEIVED_SETTLED' } });
    renderWithQuery(<AlumniDonations />);
    fireEvent.click(await screen.findByRole('button', { name: 'Attach settlement' }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).queryByLabelText(/amount/i)).toBeNull();
    fireEvent.change(within(dialog).getByLabelText(/Finance settlement reference/), { target: { value: SETTLEMENT_ID } });
    fireEvent.change(within(dialog).getByLabelText(/Settlement currency/), { target: { value: 'kes' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Link settlement' }));
    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(1));
    const [url, body, config] = api.post.mock.calls[0];
    expect(url).toBe('/alumni/contributions/finance-links');
    expect(body).toMatchObject({
      alumni_id: ALUMNUS_ID,
      relationship_version_id: RELATIONSHIP_ID,
      finance_settlement_id: SETTLEMENT_ID,
      currency: 'KES',
    });
    expect(body).not.toHaveProperty('amount');
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
  });

  it('keeps the claim unverified when the reference does not reconcile (422)', async () => {
    api.post.mockRejectedValue(httpError(422, 'contribution_currency_incompatible'));
    renderWithQuery(<AlumniDonations />);
    fireEvent.click(await screen.findByRole('button', { name: 'Attach settlement' }));
    const dialog = await screen.findByRole('dialog');
    fireEvent.change(within(dialog).getByLabelText(/Finance settlement reference/), { target: { value: SETTLEMENT_ID } });
    fireEvent.change(within(dialog).getByLabelText(/Settlement currency/), { target: { value: 'USD' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Link settlement' }));
    const alert = await within(dialog).findByTestId('contribution-failure-refused');
    expect(alert).toHaveTextContent(/different currency from the settlement\. The claim stays unverified/);
  });
});
