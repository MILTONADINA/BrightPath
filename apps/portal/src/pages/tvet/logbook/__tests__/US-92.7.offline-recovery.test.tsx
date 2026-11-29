/**
 * US-92.7 — Bounded offline evidence with unsafe-site and device-loss recovery
 * (portal supervisor half). Acceptance: BP-BLUEPRINT-0623-AC-001.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import type { PlacementCase, PlacementCaseCatalogueEntry } from '../logbook-wire-types';

const mutate = vi.fn();
vi.mock('@/hooks/useTvet/logbookAttest', () => ({
  useOpenPlacementCase: () => ({ mutate, isPending: false, error: null }),
  useRoutePlacementCase: () => ({ mutate, isPending: false, error: null }),
}));

import { RecoveryCasePanel } from '../RecoveryCasePanel';
import { routesFor } from '../RecoveryCasePanel.helpers';
import { SyncProvenancePanel } from '../SyncProvenancePanel';
import { attestBlockReason } from '../SupervisorEntryCard.helpers';
import { claimDisplay, deviceLossText } from '../logbook-view-helpers';
import { classifyLogbookError } from '../logbook-errors';

const baseCase: PlacementCase = {
  id: 'c1',
  placement_id: 'p1',
  kind: 'device_loss',
  state: 'open',
  case_version: 1,
  owner_id: 'u1',
  suspended_placement: false,
  subject_id: null,
  declared_unsynced_count: 4,
  synced_entry_count: 12,
  reason: 'Phone stolen',
  created_at: '2026-11-10T08:00:00Z',
  routes: [],
};

const catalogue: PlacementCaseCatalogueEntry[] = [
  { kind: 'device_loss', authoritative: 'server', denialCode: null, signal: 's', containment: 'c', recoveryRoutes: ['truthful_loss', 'review'] },
  { kind: 'unsafe_placement', authoritative: 'server', denialCode: null, signal: 's', containment: 'c', recoveryRoutes: ['emergency', 'transfer', 'review', 'explicit_incomplete'] },
];

const panel = (over: Partial<Parameters<typeof RecoveryCasePanel>[0]> = {}) => (
  <RecoveryCasePanel
    placementId="p1"
    placementVersion={2}
    ownerId="u1"
    cases={[baseCase]}
    casesLoading={false}
    casesError={null}
    hasMoreCases={false}
    onNextCases={vi.fn()}
    catalogue={catalogue}
    {...over}
  />
);

beforeEach(() => mutate.mockReset());

describe('US-92.7 BP-BLUEPRINT-0623-AC-001 only exact-version authorized attestations count', () => {
  it('a supervisor attestation by a signer whose authority was not in force is not shown as attested', () => {
    const d = claimDisplay('attested_by_supervisor', { counted_supervisor_attestations: 0, verification: 'unverified_claim' });
    expect(d.unverified).toBe(true);
    expect(d.label).toMatch(/not counted/);
    expect(claimDisplay('attested_by_supervisor', { counted_supervisor_attestations: 1, verification: 'attested' }).label).toBe(
      'Attested by supervisor',
    );
  });

  it('a version that changed after load cannot be attested without reload', () => {
    expect(
      attestBlockReason({ stopped: false, claimState: 'claimed', claimVersion: 4, entryVersion: 3, counted: 0 }),
    ).toMatch(/Reload/);
  });

  it('duplicate or out-of-order sync is classified as an explicit conflict', () => {
    const err = (code: string) => ({ response: { status: 409, data: { error: { code } } } });
    expect(classifyLogbookError(err('PLACEMENT.SYNC.DIVERGENT')).kind).toBe('sync_conflict');
    expect(classifyLogbookError(err('PLACEMENT.SYNC.OUT_OF_ORDER')).kind).toBe('sync_conflict');
  });
});

describe('US-92.7 BP-BLUEPRINT-0623-AC-001 unsafe-site or device-loss recovery preserves permissible evidence', () => {
  it('states device loss truthfully: only server-held entries count, declared ones are not saved', () => {
    expect(deviceLossText(baseCase)).toMatch(/server holds 12 synced entries; only these count/);
    expect(deviceLossText(baseCase)).toMatch(/4 entries were never synced. Those are not saved/);
    render(panel());
    expect(screen.getByTestId('device-loss-c1')).toHaveTextContent(/not shown as saved/);
  });

  it('offers only the catalogue routes for the case kind, and none for an unknown kind', () => {
    expect(routesFor(catalogue, 'device_loss')).toEqual(['truthful_loss', 'review']);
    expect(routesFor(catalogue, 'not_a_kind')).toEqual([]);
  });

  it('an open unsafe-placement case stops work and attestation until a person routes it', () => {
    const unsafe = { ...baseCase, id: 'c2', kind: 'unsafe_placement' as const, suspended_placement: true };
    render(panel({ cases: [unsafe] }));
    expect(screen.getByRole('alert')).toHaveTextContent(/Work and attestation are stopped/);
    expect(screen.getByText('Placement suspended')).toBeInTheDocument();
  });

  it('routing sends the case version read and the chosen route', () => {
    render(panel());
    fireEvent.click(screen.getByRole('button', { name: 'Choose recovery route' }));
    fireEvent.mouseDown(screen.getByRole('combobox', { name: /Route/ }));
    fireEvent.click(screen.getByRole('option', { name: 'Truthful loss' }));
    fireEvent.change(screen.getByLabelText(/Reason/), { target: { value: 'Unsynced entries lost' } });
    fireEvent.click(screen.getByRole('button', { name: 'Record route' }));
    expect(mutate.mock.calls[0][0]).toMatchObject({ caseId: 'c1', baseCaseVersion: 1, route: 'truthful_loss' });
    expect(typeof mutate.mock.calls[0][0].intentId).toBe('string');
  });

  it('opening a case is disabled when the placement version cannot be read', () => {
    render(panel({ placementVersion: null }));
    expect(screen.getByRole('button', { name: 'Open case' })).toBeDisabled();
  });

  it('staff do not see per-device sync data; the panel says so instead of implying it is saved', () => {
    render(<SyncProvenancePanel />);
    expect(screen.getByTestId('device-ack-denied')).toHaveTextContent(/visible to the learner only/);
  });

  it('a device acknowledgement table states that anything not listed is not saved', () => {
    render(
      <SyncProvenancePanel
        devices={{ items: [{ device_id: 'dev-1', last_acknowledged_seq: 7, acknowledged_entries: 7, last_server_received_at: '2026-11-09T10:00:00Z' }], page: 1, limit: 100, has_more: false }}
      />,
    );
    expect(screen.getByText('dev-1')).toBeInTheDocument();
    expect(screen.getByText(/not counted here are not saved on the server/)).toBeInTheDocument();
  });
});
