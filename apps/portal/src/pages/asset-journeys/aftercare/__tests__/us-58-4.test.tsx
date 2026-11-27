/**
 * US-58.4 (BP-BLUEPRINT-0760-AC-001, -FRESH026-AC-001, -FRESH026-AC-002):
 * dispose with review, separation-of-duties approval and evidence; reverse
 * only when the server reports the preconditions pass, otherwise forward
 * correction; a disposed asset is never shown as available.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, screen } from '@testing-library/react';
import DisposalPanel from '../DisposalPanel';
import { canOfferReversal } from '@/lib/api/asset-journeys-aftercare';
import { ASSET, DISPOSAL, ORG, USER, coded, intentOf, renderWithQuery } from './aftercare-test-utils';

const { get, post } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { get, post } }));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ getCurrentOrganizationId: () => ORG, user: { id: USER } }),
}));

const type = (label: RegExp, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });

function choose(label: RegExp, option: RegExp) {
  fireEvent.mouseDown(screen.getByRole('combobox', { name: label }));
  fireEvent.click(screen.getByRole('option', { name: option }));
}

function openByReference() {
  type(/^Disposal reference/i, DISPOSAL);
  fireEvent.click(screen.getByRole('button', { name: /^open$/i }));
}

function fillRequest() {
  type(/^Asset id/i, ASSET);
  type(/^Reason/i, 'Beyond economic repair');
  type(/^Current custody version/i, '5');
  for (const box of screen.getAllByRole('checkbox')) fireEvent.click(box);
}

describe('US-58.4 DisposalPanel', () => {
  beforeEach(() => {
    get.mockReset();
    post.mockReset();
  });

  it('requests a reviewed disposal under one intent and blocks the requester from approving', async () => {
    post.mockResolvedValueOnce({
      data: { id: DISPOSAL, asset_id: ASSET, method: 'TRANSFER', state: 'REVIEWED', requested_by: USER },
    });
    renderWithQuery(<DisposalPanel />);
    fillRequest();
    fireEvent.click(screen.getByRole('button', { name: /request disposal/i }));
    expect(await screen.findByText(/you requested this disposal/i)).toBeInTheDocument();
    const call = post.mock.calls[0];
    expect(call[0]).toBe('/assets/disposals');
    intentOf(call);
    expect(call[1]).toMatchObject({
      organizationId: ORG,
      assetId: ASSET,
      review: { valuation: true, data: true, safety: true },
      baseCustodyVersion: 5,
    });
    expect(screen.getByRole('button', { name: /approve disposal/i })).toBeDisabled();
    expect(screen.getByRole('button', { name: /refuse disposal/i })).toBeDisabled();
  });

  it('shows the refusal and keeps history when reviews are missing', async () => {
    post.mockRejectedValueOnce(coded(422, 'ASSET.DISPOSAL.REVIEW_MISSING', { missing: ['safety'] }));
    renderWithQuery(<DisposalPanel />);
    type(/^Asset id/i, ASSET);
    type(/^Reason/i, 'Old');
    type(/^Current custody version/i, '1');
    fireEvent.click(screen.getByRole('button', { name: /request disposal/i }));
    expect(await screen.findByText(/reviews must all be current/i)).toBeInTheDocument();
    expect(screen.getByRole('list', { name: /missing inputs/i })).toHaveTextContent('safety');
  });

  it('an independent approver approves an existing disposal by reference', async () => {
    post.mockResolvedValueOnce({
      data: { id: 'ap-1', disposal_id: DISPOSAL, approver_id: USER, decision: 'APPROVE' },
    });
    renderWithQuery(<DisposalPanel />);
    openByReference();
    fireEvent.click(screen.getByRole('button', { name: /approve disposal/i }));
    expect(await screen.findByText(/approved\. record the evidence/i)).toBeInTheDocument();
    const call = post.mock.calls[0];
    expect(call[0]).toBe(`/assets/disposals/${DISPOSAL}/approval`);
    expect(call[1]).toMatchObject({ decision: 'APPROVE' });
    intentOf(call);
  });

  it('records evidence and reconciliation, then shows the asset as disposed and not available', async () => {
    post.mockResolvedValueOnce({
      data: {
        id: 'ev-1',
        disposal_id: DISPOSAL,
        evidence_kind: 'TRANSFER',
        evidence_ref: 'EV-7',
        accounting_ref: 'JNL-7',
        proceeds_amount: null,
        proceeds_currency: null,
      },
    });
    renderWithQuery(<DisposalPanel />);
    choose(/approved method/i, /^transfer$/i);
    openByReference();
    fireEvent.click(screen.getByRole('button', { name: /evidence and reconciliation/i }));
    type(/^Evidence reference/i, 'EV-7');
    type(/^Accounting reconciliation reference/i, 'JNL-7');
    fireEvent.click(screen.getByRole('button', { name: /record evidence and dispose/i }));
    expect(await screen.findByText('Disposed — not available')).toBeInTheDocument();
    const call = post.mock.calls[0];
    expect(call[0]).toBe(`/assets/disposals/${DISPOSAL}/evidence`);
    expect(call[1]).toMatchObject({ evidenceKind: 'TRANSFER', evidenceRef: 'EV-7', accountingRef: 'JNL-7' });
    expect(call[1]).not.toHaveProperty('proceedsAmount');
    intentOf(call);
    expect(screen.queryByText(/^available$/i)).not.toBeInTheDocument();
  });

  it('offers only a forward correction, with an explanation, when the server has not reported PASS', async () => {
    post.mockResolvedValueOnce({
      data: { id: 'c-1', disposal_id: DISPOSAL, kind: 'FORWARD', accounting_ref: 'JNL-9' },
    });
    renderWithQuery(<DisposalPanel />);
    choose(/approved method/i, /^destruction$/i);
    openByReference();
    fireEvent.click(screen.getByRole('button', { name: /corrections/i }));
    expect(screen.queryByRole('button', { name: /reverse disposal/i })).not.toBeInTheDocument();
    expect(screen.getByText(/only a forward correction is available/i)).toBeInTheDocument();
    expect(screen.getByText(/destroyed or sold/i)).toBeInTheDocument();
    type(/^Corrected value/i, '50.00');
    type(/^Value currency/i, 'kes');
    type(/^Accounting reference/i, 'JNL-9');
    type(/^Reason/i, 'Wrong value');
    fireEvent.click(screen.getByRole('button', { name: /^forward correction$/i }));
    expect(await screen.findByText(/stays disposed and unavailable/i)).toBeInTheDocument();
    const call = post.mock.calls[0];
    expect(call[0]).toBe(`/assets/disposals/${DISPOSAL}/corrections`);
    expect(call[1]).toMatchObject({ valueAmount: '50.00', valueCurrency: 'KES' });
    intentOf(call);
  });

  it('reversal is offered only for a DISPOSED record the server reports as PASS', () => {
    expect(canOfferReversal({ state: 'DISPOSED', reversal_preconditions: 'PASS' })).toBe(true);
    expect(canOfferReversal({ state: 'DISPOSED', reversal_preconditions: 'FAIL' })).toBe(false);
    expect(canOfferReversal({ state: 'DISPOSED', reversal_preconditions: undefined })).toBe(false);
    expect(canOfferReversal({ state: 'APPROVED', reversal_preconditions: 'PASS' })).toBe(false);
  });

  it('a disabled disposal operation shows the denied state by code', async () => {
    post.mockRejectedValueOnce(coded(404, 'RELEASE.OPERATION.DISABLED'));
    renderWithQuery(<DisposalPanel />);
    fillRequest();
    fireEvent.click(screen.getByRole('button', { name: /request disposal/i }));
    expect(await screen.findByText(/not enabled for this school/i)).toBeInTheDocument();
  });
});
