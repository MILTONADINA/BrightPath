/**
 * FR-013 (BP-BLUEPRINT-0733-001): each journey shows connected-only or a
 * bounded signed cached projection as the server selected it; an
 * inadmissible cache is shown collapsed to connected-only; offline is
 * explicit (nothing saved locally) and no effect or read runs from a cache.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { waitFor } from '@testing-library/react';
import { wrap, journeyPage, ORG_ID } from './international-test-utils';

let online = true;
const listAlumniJourneys = vi.fn();
const reconcileAlumniWire = vi.fn();
const initiateAlumniWire = vi.fn();

vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => online }));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', organization_id: ORG_ID }, hasRole: () => true }),
}));
vi.mock('@/lib/api/alumni-international', async () => {
  const actual = await vi.importActual<typeof import('@/lib/api/alumni-international')>(
    '@/lib/api/alumni-international',
  );
  return {
    ...actual,
    listAlumniJourneys: (...a: unknown[]) => listAlumniJourneys(...a),
    reconcileAlumniWire: (...a: unknown[]) => reconcileAlumniWire(...a),
    initiateAlumniWire: (...a: unknown[]) => initiateAlumniWire(...a),
  };
});

import JourneyEvidence from '@/pages/alumni/international/JourneyEvidence';
import InternationalTransfers from '@/pages/alumni/international/InternationalTransfers';

describe('FR-013 connected-only and offline honesty', () => {
  beforeEach(() => {
    online = true;
    listAlumniJourneys.mockReset();
    reconcileAlumniWire.mockReset();
    initiateAlumniWire.mockReset();
  });

  it('shows an inadmissible signed cache as connected only with the reason', async () => {
    listAlumniJourneys.mockResolvedValue(journeyPage());
    const { findByTestId } = wrap(<JourneyEvidence />);
    const row = await findByTestId('journey-aaaaaaaa-0000-4000-8000-000000000002');
    expect(row.textContent).toMatch(/Cache not admissible .*so connected only/);
  });

  it('shows an admitted bounded signed cache as such, without collapse text', async () => {
    const page = journeyPage();
    page.data = [{ ...page.data[1], effective_mode: 'SIGNED_CACHE', admitted_in_profile: 'P1' }];
    listAlumniJourneys.mockResolvedValue(page);
    const { findByTestId } = wrap(<JourneyEvidence />);
    const row = await findByTestId(`journey-${page.data[0].id}`);
    expect(row.textContent).toContain('Signed cached projection (bounded)');
    expect(row.textContent).not.toMatch(/Cache not admissible/);
  });

  it('journey evidence offline: explicit state, nothing saved locally, no request', async () => {
    online = false;
    const { getByTestId, queryByTestId } = wrap(<JourneyEvidence />);
    expect(getByTestId('state-offline').textContent).toMatch(/Nothing is saved on this device/);
    expect(getByTestId('state-offline').textContent).toMatch(/nothing is queued/);
    expect(queryByTestId('state-error')).toBeNull();
    await waitFor(() => expect(listAlumniJourneys).not.toHaveBeenCalled());
  });

  it('transfers offline: lookup disabled, no read and no effect from a cache', async () => {
    online = false;
    const utils = wrap(<InternationalTransfers />);
    expect(utils.getByTestId('wire-disabled')).toBeTruthy();
    expect(utils.getByTestId('state-offline')).toBeTruthy();
    expect((utils.getByRole('button', { name: 'Look up attempt' }) as HTMLButtonElement).disabled).toBe(true);
    await waitFor(() => {
      expect(reconcileAlumniWire).not.toHaveBeenCalled();
      expect(initiateAlumniWire).not.toHaveBeenCalled();
    });
  });
});
