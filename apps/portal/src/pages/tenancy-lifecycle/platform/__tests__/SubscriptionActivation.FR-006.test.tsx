/**
 * FR-006 (BP-SAAS-ACTIVATE-001): terms activate only from an approved offer
 * (and conclusive evidence for a charged offer). The dialog lists only
 * presentable offers, requires the evidence reference for a charged offer,
 * sends intent_id + Idempotency-Key, and shows typed refusals with input kept.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';

const mockGet = vi.fn();
const mockPost = vi.fn();
vi.mock('@/lib/backend-api', () => ({
  backendApi: { get: (...a: unknown[]) => mockGet(...a), post: (...a: unknown[]) => mockPost(...a) },
}));
vi.mock('../platform-lifecycle-shared', async () => {
  const actual = await vi.importActual<typeof import('../platform-lifecycle-shared')>('../platform-lifecycle-shared');
  return { ...actual, offerTermsDigest: vi.fn(async () => 'a'.repeat(64)) };
});

import SubscriptionActivationDialog from '../SubscriptionActivationDialog';
import { NO_OFFER_COPY, formatInstant } from '../platform-lifecycle-shared';
import { TENANT_ID, TENANT_NAME, approvedOffer, refusal, renderWithClient } from './render-helpers';

function renderDialog(onDone = vi.fn()) {
  renderWithClient(
    <SubscriptionActivationDialog open tenantId={TENANT_ID} tenantName={TENANT_NAME} onClose={vi.fn()} onDone={onDone} />,
  );
  return onDone;
}

async function chooseOffer(label: RegExp) {
  fireEvent.mouseDown(await screen.findByRole('combobox'));
  fireEvent.click(within(screen.getByRole('listbox')).getByText(label));
}

describe('FR-006 subscription activation dialog', () => {
  beforeEach(() => {
    mockGet.mockReset();
    mockPost.mockReset();
  });

  it('shows the empty state when no approved offer is addressed to the tenant', async () => {
    mockGet.mockResolvedValue({
      data: {
        items: [
          approvedOffer({ id: 'd1', state: 'draft', approved_by: null }),
          approvedOffer({ id: 'x1', eligible_tenant_id: '99999999-9999-4999-8999-999999999999' }),
          approvedOffer({ id: 'e1', valid_to: new Date(Date.now() - 1000).toISOString() }),
        ],
        next_cursor: null,
      },
    });
    renderDialog();
    expect(await screen.findByText(NO_OFFER_COPY)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Activate terms' })).toBeDisabled();
  });

  it('BP-SAAS-ACTIVATE-001 INV-AUTHZ-046: reads its choices from the activation supporting read, never the operator catalogue', async () => {
    mockGet.mockResolvedValue({ data: { items: [approvedOffer({ price_amount: '0' })], truncated: false } });
    renderDialog();
    await chooseOffer(/first-school v2/);
    expect(mockGet).toHaveBeenCalledTimes(1);
    const [path, config] = mockGet.mock.calls[0];
    expect(path).toBe(`/platform/tenants/${TENANT_ID}/activation-offers`);
    expect(config).toEqual({ params: { limit: 100 } });
    expect(mockGet.mock.calls.some(([p]) => p === '/platform/commercial-offers')).toBe(false);
  });

  it('BP-SAAS-ACTIVATE-001 INV-AUTHZ-046: a truncated activation read says so instead of silently dropping offers', async () => {
    mockGet.mockResolvedValue({ data: { items: [], truncated: true } });
    renderDialog();
    expect(
      await screen.findByText(`${NO_OFFER_COPY} Only the first 100 approved offers were checked.`),
    ).toBeInTheDocument();
  });

  it('BP-SAAS-ACTIVATE-001 FR-006: each activation choice names the entitlement end the tenant subscription will run to', async () => {
    const ends = '2027-06-30T00:00:00.000Z';
    mockGet.mockResolvedValue({
      data: { items: [approvedOffer({ price_amount: '0', entitlement_ends_at: ends })], truncated: false },
    });
    renderDialog();
    fireEvent.mouseDown(await screen.findByRole('combobox'));
    const option = within(screen.getByRole('listbox')).getByText(/first-school v2/);
    expect(option).toHaveTextContent(`entitlement ends ${formatInstant(ends)}`);
  });

  it('requires evidence for a charged offer and sends intent_id with a matching Idempotency-Key', async () => {
    mockGet.mockResolvedValue({ data: { items: [approvedOffer()], next_cursor: null } });
    mockPost.mockResolvedValue({ data: { id: 't1', state: 'pending_evidence' } });
    const onDone = renderDialog();
    await chooseOffer(/first-school v2/);
    fireEvent.change(screen.getByLabelText('Confirmation'), { target: { value: 'first-school v2' } });
    expect(screen.getByRole('button', { name: 'Activate terms' })).toBeDisabled();
    fireEvent.change(screen.getByLabelText(/Collection evidence reference/), { target: { value: 'COLL-42' } });
    fireEvent.click(screen.getByRole('button', { name: 'Activate terms' }));
    await waitFor(() => expect(onDone).toHaveBeenCalledWith({ id: 't1', state: 'pending_evidence' }));
    const [path, body, config] = mockPost.mock.calls[0];
    expect(path).toBe(`/platform/tenants/${TENANT_ID}/subscriptions`);
    expect(body).toMatchObject({ offer_id: approvedOffer().id, offer_version: 2, evidence_ref: 'COLL-42', terms_digest: 'a'.repeat(64) });
    expect(typeof body.intent_id).toBe('string');
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
  });

  it('shows OFFER_UNAVAILABLE and EVIDENCE_REQUIRED refusals with a next step and keeps input', async () => {
    mockGet.mockResolvedValue({ data: { items: [approvedOffer()], next_cursor: null } });
    mockPost.mockRejectedValueOnce(refusal('SAAS.OFFER.UNAVAILABLE'));
    mockPost.mockRejectedValueOnce(refusal('SAAS.ACTIVATION.EVIDENCE_REQUIRED'));
    renderDialog();
    await chooseOffer(/first-school v2/);
    fireEvent.change(screen.getByLabelText(/Collection evidence reference/), { target: { value: 'COLL-42' } });
    fireEvent.change(screen.getByLabelText('Confirmation'), { target: { value: 'first-school v2' } });
    fireEvent.click(screen.getByRole('button', { name: 'Activate terms' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/Choose a current approved offer/);
    expect(screen.getByLabelText(/Collection evidence reference/)).toHaveValue('COLL-42');
    fireEvent.click(screen.getByRole('button', { name: 'Activate terms' }));
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent(/conclusive collection evidence reference is required/));
    // Retry reuses the same intent so the server returns one effect.
    expect(mockPost.mock.calls[0][1].intent_id).toBe(mockPost.mock.calls[1][1].intent_id);
  });

  it.each([
    ['0.01', true],
    ['0.00', false],
    ['999999999999.99', true],
  ] as const)('requires collection evidence for exact price %s: %s', async (price_amount, charged) => {
    mockGet.mockResolvedValue({ data: { items: [approvedOffer({ price_amount })], next_cursor: null } });
    renderDialog();
    await chooseOffer(/first-school v2/);
    fireEvent.change(screen.getByLabelText('Confirmation'), { target: { value: 'first-school v2' } });
    const evidence = screen.getByLabelText(/Collection evidence reference/);
    expect(evidence).toHaveAttribute('aria-invalid', 'false');
    if (charged) {
      expect(evidence).toBeRequired();
      expect(screen.getByRole('button', { name: 'Activate terms' })).toBeDisabled();
    } else {
      expect(evidence).not.toBeRequired();
      expect(screen.getByRole('button', { name: 'Activate terms' })).toBeEnabled();
    }
  });

  it('does not send anything while offline', async () => {
    mockGet.mockResolvedValue({ data: { items: [approvedOffer({ price_amount: '0' })], next_cursor: null } });
    renderDialog();
    await chooseOffer(/first-school v2/);
    fireEvent.change(screen.getByLabelText('Confirmation'), { target: { value: 'first-school v2' } });
    const spy = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    fireEvent.click(screen.getByRole('button', { name: 'Activate terms' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('You are offline; nothing was saved');
    expect(mockPost).not.toHaveBeenCalled();
    spy.mockRestore();
  });
});
