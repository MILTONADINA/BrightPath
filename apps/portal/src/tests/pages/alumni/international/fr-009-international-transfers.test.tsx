/**
 * FR-008 / FR-009 (BP-BLUEPRINT-0730-001) / US-49.4: international transfers
 * are not available, administrators see the missing prerequisites, no
 * initiate control exists while any is missing, and reconciliation of a
 * prior intent stays available as a read.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, waitFor } from '@testing-library/react';
import { wrap, envelopeError, ORG_ID, INTENT_ID } from './international-test-utils';

let online = true;
let isAdmin = true;
const reconcileAlumniWire = vi.fn();
const initiateAlumniWire = vi.fn();

vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => online }));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    profile: { id: 'u1', organization_id: ORG_ID },
    hasRole: (r: string) => isAdmin && r === 'admin',
  }),
}));
vi.mock('@/lib/api/alumni-international', async () => {
  const actual = await vi.importActual<typeof import('@/lib/api/alumni-international')>(
    '@/lib/api/alumni-international',
  );
  return {
    ...actual,
    reconcileAlumniWire: (...a: unknown[]) => reconcileAlumniWire(...a),
    initiateAlumniWire: (...a: unknown[]) => initiateAlumniWire(...a),
  };
});

import InternationalTransfers from '@/pages/alumni/international/InternationalTransfers';

function lookUp(utils: ReturnType<typeof wrap>, value: string) {
  fireEvent.change(utils.getByLabelText('Wire intent ID'), { target: { value } });
  fireEvent.click(utils.getByRole('button', { name: 'Look up attempt' }));
}

describe('FR-009 international transfers', () => {
  beforeEach(() => {
    online = true;
    isAdmin = true;
    reconcileAlumniWire.mockReset();
    initiateAlumniWire.mockReset();
  });

  it('shows the disabled state and the missing prerequisite list to administrators', () => {
    const utils = wrap(<InternationalTransfers />);
    expect(utils.getByTestId('wire-disabled').textContent).toContain(
      'International transfers are not available',
    );
    const list = utils.getByTestId('wire-prerequisites').textContent ?? '';
    for (const item of [
      'release profile',
      'account ownership',
      'destination country',
      'currency',
      'compliance',
      'fees and FX',
      'callback and reconciliation',
      'Refund and recovery',
    ]) {
      expect(list).toContain(item);
    }
    expect(list).toMatch(/chapters and abroad-location consent do not give authority/i);
  });

  it('hides the prerequisite list from non-administrators but keeps the disabled state', () => {
    isAdmin = false;
    const utils = wrap(<InternationalTransfers />);
    expect(utils.getByTestId('wire-disabled')).toBeTruthy();
    expect(utils.queryByTestId('wire-prerequisites')).toBeNull();
  });

  it('offers no initiate control and never calls initiate', () => {
    const utils = wrap(<InternationalTransfers />);
    const buttons = utils.getAllByRole('button').map((b) => b.textContent ?? '');
    expect(buttons).toEqual(['Look up attempt']);
    expect(utils.queryByRole('button', { name: /initiate|send|new transfer|start/i })).toBeNull();
    expect(initiateAlumniWire).not.toHaveBeenCalled();
  });

  it('reconciles a prior indeterminate intent without starting a new attempt', async () => {
    reconcileAlumniWire.mockResolvedValue({
      intent_id: INTENT_ID,
      state: 'INDETERMINATE',
      denial_reasons: [],
      reconciliation_ref: 'rec-1',
      reconciliation_open: true,
      currency: 'USD',
      amount_minor: '150000',
    });
    const utils = wrap(<InternationalTransfers />);
    lookUp(utils, INTENT_ID);
    const result = await utils.findByTestId('wire-attempt');
    expect(reconcileAlumniWire).toHaveBeenCalledWith({ organization_id: ORG_ID, intent_id: INTENT_ID });
    expect(result.textContent).toContain('Indeterminate: reconciliation open');
    expect(result.textContent).toContain('do not start a new transfer');
    expect(result.textContent).toContain('150000 minor units of USD');
    expect(initiateAlumniWire).not.toHaveBeenCalled();
  });

  it('shows the recorded denial reasons of a denied attempt', async () => {
    reconcileAlumniWire.mockResolvedValue({
      intent_id: INTENT_ID,
      state: 'DENIED',
      denial_reasons: ['WIRE_SETTLEMENT_DISABLED', 'UNKNOWN_COUNTRY', 'CHAPTER_OR_LOCATION_CONSENT_IS_NOT_WIRE_AUTHORITY'],
      reconciliation_ref: null,
      reconciliation_open: false,
      currency: 'EUR',
      amount_minor: '100',
    });
    const utils = wrap(<InternationalTransfers />);
    lookUp(utils, INTENT_ID);
    const result = await utils.findByTestId('wire-attempt');
    expect(result.textContent).toContain('Wire settlement is disabled');
    expect(result.textContent).toContain('Country is unknown or not approved');
    expect(result.textContent).toContain('Chapter or abroad-location consent gives no authority for a wire');
  });

  it('rejects a malformed intent ID before asking the server', async () => {
    const utils = wrap(<InternationalTransfers />);
    lookUp(utils, 'not-an-id');
    expect(await utils.findByText('Enter the intent ID in UUID form.')).toBeTruthy();
    expect(reconcileAlumniWire).not.toHaveBeenCalled();
  });

  it('distinguishes not found, denied and disabled lookups', async () => {
    reconcileAlumniWire.mockRejectedValue(envelopeError(404, 'RESOURCE.NOT_FOUND'));
    const a = wrap(<InternationalTransfers />);
    lookUp(a, INTENT_ID);
    await a.findByTestId('wire-not-found');
    a.unmount();

    reconcileAlumniWire.mockRejectedValue(envelopeError(403, 'OPERATION.NOT_PERMITTED'));
    const b = wrap(<InternationalTransfers />);
    lookUp(b, INTENT_ID);
    await b.findByTestId('state-denied');
    b.unmount();

    reconcileAlumniWire.mockRejectedValue(envelopeError(404, 'RELEASE.OPERATION.DISABLED'));
    const c = wrap(<InternationalTransfers />);
    lookUp(c, INTENT_ID);
    await c.findByTestId('state-disabled');
    await waitFor(() => expect(c.queryByTestId('wire-not-found')).toBeNull());
  });
});
