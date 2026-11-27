/**
 * Feature 38 row US-38.1 (BP-TRANSPORT-VEHICLE-001). D4 anchor: what the
 * officer sees for vehicle records — the server label verbatim, blockers
 * listed, no fitness claim, and the manual procedure when unconfirmed.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';

const api = vi.hoisted(() => ({ get: vi.fn(), patch: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: api }));

import { VehicleSafetyRecordsDialog } from './custody/VehicleSafetyRecordsDialog';

const ASSURANCE_CLAIM = /\b(?:safe|safely|roadworthy|certified|guaranteed|fit)\b|\ball\s+(?:the\s+)?(?:(?:children|learners|students|kids)\s+)?aboard\b/i;

function wrap(ui: ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

const VEHICLE = '11111111-1111-4111-8111-111111111111';

describe('BPA-TRANSPORT D4', () => {
  beforeEach(() => { api.get.mockReset(); api.patch.mockReset(); });

  it('BP-TRANSPORT-VEHICLE-AC-001: stale capacity or missing safety evidence blocks new assignments; no fitness claim', async () => {
    api.get.mockResolvedValueOnce({
      data: {
        vehicleId: VEHICLE,
        status: 'records_incomplete',
        label: 'records incomplete',
        assignable: false,
        blockers: [{ code: 'capacity_stale' }, { code: 'evidence_missing', kind: 'insurance' }],
      },
    });
    wrap(<VehicleSafetyRecordsDialog vehicleId={VEHICLE} registration="KAA 123A" open onClose={() => {}} />);

    const status = await screen.findByTestId('vehicle-records-status');
    expect(status.textContent).toContain('records incomplete');
    expect(status.textContent).toContain('No new learner can be assigned');
    expect(status.textContent).toContain('Capacity record is out of date');
    expect(status.textContent).toContain('Required record missing: insurance');
    expect(api.get).toHaveBeenCalledWith(`/transport/vehicles/${VEHICLE}/records`);
    expect(document.body.textContent ?? '').not.toMatch(ASSURANCE_CLAIM);
  });
});

describe('US-38.1 vehicle safety-evidence entry', () => {
  beforeEach(() => { api.get.mockReset(); api.patch.mockReset(); });

  it('saves evidence with one intent id and shows the complete label without a safety claim', async () => {
    api.get
      .mockResolvedValueOnce({ data: { vehicleId: VEHICLE, status: 'records_incomplete', label: 'records incomplete', assignable: false, blockers: [{ code: 'evidence_missing', kind: 'insurance' }] } })
      .mockResolvedValueOnce({ data: { vehicleId: VEHICLE, status: 'records_complete', label: 'records complete', assignable: true, blockers: [] } });
    api.patch.mockResolvedValueOnce({ data: {} });
    wrap(<VehicleSafetyRecordsDialog vehicleId={VEHICLE} registration="KAA 123A" open onClose={() => {}} />);
    await screen.findByText('records incomplete');

    fireEvent.change(screen.getByLabelText('Record kind'), { target: { value: 'insurance' } });
    fireEvent.change(screen.getByLabelText('Reference'), { target: { value: 'POL-42' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save record' }));

    await screen.findByText('records complete');
    const [path, body] = api.patch.mock.calls[0];
    expect(path).toBe(`/transport/vehicles/${VEHICLE}`);
    expect(body.evidence).toEqual([{ kind: 'insurance', reference: 'POL-42' }]);
    expect(body.intent_id).toMatch(/^[0-9a-f-]{36}$/);
    expect(document.body.textContent ?? '').not.toMatch(ASSURANCE_CLAIM);
  });

  it('shows the manual procedure, never a status, when the records read is unconfirmed', async () => {
    api.get.mockRejectedValueOnce({ response: { status: 503, data: { error: { code: 'TRANSPORT.OUTAGE.MANUAL_PROCEDURE' } } } });
    wrap(<VehicleSafetyRecordsDialog vehicleId={VEHICLE} registration="KAA 123A" open onClose={() => {}} />);
    await waitFor(() => expect(screen.getByTestId('transport-manual-procedure')).toBeTruthy());
    expect(screen.queryByTestId('vehicle-records-status')).toBeNull();
  });
});
