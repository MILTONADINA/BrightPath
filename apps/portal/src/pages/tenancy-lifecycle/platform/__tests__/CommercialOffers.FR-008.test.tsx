/**
 * FR-008 (BP-SAAS-CATALOG-001): the operator catalogue shows each versioned
 * offer's approval and validity state in text, pages with "Load more" (<=100),
 * approves a draft only through the server (approver != author enforced
 * there) and never lists a draft, expired or other-tenant offer as a choice.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';

const mockGet = vi.fn();
const mockPost = vi.fn();
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'approver-2' } }) }));
const elevated = vi.hoisted(() => vi.fn(async () => true));
vi.mock('@/components/web-session/useStepUp', () => ({ useStepUp: () => ({ requestStepUp: elevated }) }));
vi.mock('@/components/navigation/capability-projection/useCapabilityProjection', () => ({ useIsOperationAdmitted: () => true }));
vi.mock('@/lib/backend-api', () => ({
  backendApi: { get: (...a: unknown[]) => mockGet(...a), post: (...a: unknown[]) => mockPost(...a) },
}));

import CommercialOffersPage from '../CommercialOffersPage';
import { presentableOffers } from '../platform-lifecycle-shared';
import { emptyOfferForm, offerBody, validateOfferForm } from '../offer-form';
import { TENANT_ID, approvedOffer, refusal, renderWithClient } from './render-helpers';

const draft = approvedOffer({ id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', version: 3, state: 'draft', approved_by: null, approved_at: null });
const expired = approvedOffer({ id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', version: 1, valid_to: new Date(Date.now() - 1000).toISOString() });

describe('FR-008 commercial offer catalogue', () => {
  beforeEach(() => {
    mockGet.mockReset();
    mockPost.mockReset();
  });

  it('labels approval and expiry state in text and pages with Load more', async () => {
    mockGet
      .mockResolvedValueOnce({ data: { items: [approvedOffer(), draft], next_cursor: draft.id } })
      .mockResolvedValueOnce({ data: { items: [expired], next_cursor: null } });
    renderWithClient(<CommercialOffersPage />);
    expect(await screen.findByText(/Approved and current/)).toBeInTheDocument();
    expect(screen.getByText(/Draft — awaiting a second operator’s approval/)).toBeInTheDocument();
    expect(mockGet.mock.calls[0][1].params).toEqual({ limit: 100 });
    fireEvent.click(screen.getByRole('button', { name: 'Load more' }));
    expect(await screen.findByText(/^Expired/)).toBeInTheDocument();
    expect(mockGet.mock.calls[1][1].params).toEqual({ limit: 100, cursor: draft.id });
    expect(screen.queryByRole('button', { name: 'Load more' })).not.toBeInTheDocument();
  });

  it('approves a draft with intent_id + Idempotency-Key after the exact literal', async () => {
    mockGet.mockResolvedValue({ data: { items: [draft], next_cursor: null } });
    mockPost.mockResolvedValue({ data: { ...draft, state: 'approved' } });
    renderWithClient(<CommercialOffersPage />);
    fireEvent.click(await screen.findByRole('button', { name: 'Review and approve' }));
    const approve = screen.getByRole('button', { name: 'Approve' });
    expect(approve).toBeDisabled();
    fireEvent.change(screen.getByLabelText('Confirmation'), { target: { value: 'first-school v3' } });
    fireEvent.click(approve);
    await waitFor(() => expect(mockPost).toHaveBeenCalled());
    expect(elevated).toHaveBeenCalledWith('PLATFORM_TENANT_LIFECYCLE');
    expect(elevated.mock.invocationCallOrder[0]).toBeLessThan(mockPost.mock.invocationCallOrder[0]);
    const [path, body, config] = mockPost.mock.calls[0];
    expect(path).toBe(`/platform/commercial-offers/${draft.id}/approve`);
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
    expect(await screen.findByText(/approved\./)).toBeInTheDocument();
  });

  it('shows the approver-must-differ refusal from the server and keeps the dialog open', async () => {
    mockGet.mockResolvedValue({ data: { items: [draft], next_cursor: null } });
    mockPost.mockRejectedValue(refusal('SAAS.OFFER.APPROVAL_CONFLICT'));
    renderWithClient(<CommercialOffersPage />);
    fireEvent.click(await screen.findByRole('button', { name: 'Review and approve' }));
    fireEvent.change(screen.getByLabelText('Confirmation'), { target: { value: 'first-school v3' } });
    fireEvent.click(screen.getByRole('button', { name: 'Approve' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/approver must be a different operator/);
    expect(screen.getByLabelText('Confirmation')).toHaveValue('first-school v3');
  });

  it('shows the neutral denied state when the catalogue grant is missing', async () => {
    mockGet.mockRejectedValue(refusal('LIFECYCLE.OPERATION.NOT_GRANTED', 403));
    renderWithClient(<CommercialOffersPage />);
    expect(await screen.findByText('This action is not available for your account.')).toBeInTheDocument();
  });

  it('never presents a draft, expired, other-tenant or cohort offer as a choice', () => {
    const other = approvedOffer({ id: 'c', eligible_tenant_id: '99999999-9999-4999-8999-999999999999' });
    const cohort = approvedOffer({ id: 'd', cohort: 'pilot' });
    const choices = presentableOffers([approvedOffer(), draft, expired, other, cohort] as never, TENANT_ID);
    expect(choices.map((o) => o.id)).toEqual([approvedOffer().id]);
  });

  it('validates a draft and sends trial days and conversion together', () => {
    const v = { ...emptyOfferForm(TENANT_ID), offer_key: 'k1', plan_code: 'core', country_code: 'KE', currency: 'KES', price_amount: '10.50', tax_code: 'VAT', tax_rate: '0.16', terms_ref: 'REF-1', valid_from: '2026-12-01T00:00', valid_to: '2027-12-01T00:00', trial_days: '14' };
    expect(validateOfferForm(v)).toEqual({});
    expect(offerBody(v)).toMatchObject({ trial_days: 14, trial_conversion: 'none', price_amount: '10.50' });
    expect(validateOfferForm({ ...v, valid_to: '2026-11-01T00:00' }).valid_to).toBeDefined();
    expect(validateOfferForm({ ...v, entitlements: '[]' }).entitlements).toBeDefined();
  });
});
