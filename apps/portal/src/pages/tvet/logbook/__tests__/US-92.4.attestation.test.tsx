/**
 * US-92.4 — Attributable, versioned log attestations (portal supervisor half).
 * Acceptance: BP-BLUEPRINT-0620-AC-001, BP-BLUEPRINT-0623-FRESH021-AC-002.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import type { SupervisorLogEntry } from '../logbook-wire-types';

const mutate = vi.fn();
const hookState: Record<string, unknown> = {};

vi.mock('@/hooks/useTvet/logbookAttest', () => ({
  useLogbookClaimState: (id: string) => (hookState[`claim:${id}`] ?? { isLoading: true }),
  useSupervisorAttest: () => hookState.attest ?? { mutate, isPending: false, error: null },
  useRaiseLogbookDispute: () => ({ mutate, isPending: false, error: null }),
  useResolveLogbookDispute: () => ({ mutate, isPending: false, error: null }),
}));

import { SupervisorEntryCard, type EntryContext } from '../SupervisorEntryCard';
import { attestBlockReason } from '../SupervisorEntryCard.helpers';
import { AttestEntryDialog } from '../AttestEntryDialog';
import { ResolveDisputeDialog } from '../DisputeDialogs';
import { ClaimStateChip } from '../ClaimStateChip';
import { correctionChain, claimDisplay } from '../logbook-view-helpers';

const entry: SupervisorLogEntry = {
  id: 'e2',
  entry_version: 3,
  entry_date: '2026-11-02',
  week_number: 5,
  hours_worked: 8,
  activities_description: 'Wired a distribution board',
  skills_learned: null,
  counted_supervisor_attestations: 0,
  uncounted_supervisor_attestations: 0,
  learner_attested: true,
  verification: 'unverified_claim',
  evidence: [],
};

const ctx = (over: Partial<EntryContext> = {}): EntryContext => ({
  employerOutage: false,
  stopped: false,
  historyRows: [],
  historyUnavailable: false,
  historyLoading: false,
  onReload: vi.fn(),
  ...over,
});

const claim = (state: string, extra: Record<string, unknown> = {}) => ({
  isLoading: false,
  error: null,
  data: {
    entry_id: 'e2',
    entry_version: 3,
    claim_state: state,
    learner_attested: true,
    supervisor_attested: false,
    open_dispute_id: null,
    supervisor_attestation_pending: true,
    ...extra,
  },
});

const httpError = (status: number, code: string) => ({ response: { status, data: { error: { code } } } });

beforeEach(() => {
  mutate.mockReset();
  for (const k of Object.keys(hookState)) delete hookState[k];
});

describe('US-92.4 BP-BLUEPRINT-0620-AC-001 a timestamped photo alone is an unverified claim', () => {
  it('labels claimed and learner-attested entries as unverified', () => {
    expect(claimDisplay('claimed', null).label).toBe('Claimed (unverified)');
    expect(claimDisplay('attested_by_learner', null).unverified).toBe(true);
  });

  it('shows an entry with no released evidence as an unverified claim', () => {
    hookState['claim:e2'] = claim('claimed');
    render(<SupervisorEntryCard entry={entry} ctx={ctx()} />);
    expect(screen.getByTestId('claim-state-chip')).toHaveTextContent('Claimed (unverified)');
    expect(screen.getByText(/None released. The entry remains an unverified claim/)).toBeInTheDocument();
  });

  it('marks quarantined evidence as not counting', () => {
    hookState['claim:e2'] = claim('claimed');
    const withPhoto = { ...entry, evidence: [{ id: 'v1', entry_version: 3, purpose: 'timestamped_photo', scan_state: 'quarantined' }] };
    render(<SupervisorEntryCard entry={withPhoto} ctx={ctx()} />);
    expect(screen.getByText(/quarantined; does not count as evidence/)).toBeInTheDocument();
  });

  it('attests the exact version shown with a stable intent id', () => {
    render(<AttestEntryDialog open entry={entry} onClose={vi.fn()} onReload={vi.fn()} />);
    fireEvent.change(screen.getByLabelText(/Attestation statement/), { target: { value: 'Confirmed on site' } });
    fireEvent.click(screen.getByRole('button', { name: 'Attest version 3' }));
    fireEvent.click(screen.getByRole('button', { name: 'Attest version 3' }));
    expect(mutate).toHaveBeenCalledTimes(2);
    const [first] = mutate.mock.calls[0];
    const [second] = mutate.mock.calls[1];
    expect(first).toMatchObject({ entryId: 'e2', entryVersion: 3, signature: 'Confirmed on site' });
    expect(second.intentId).toBe(first.intentId);
  });

  it('a stale version answer asks for a reload and offers no blind retry', () => {
    const onReload = vi.fn();
    hookState.attest = { mutate, isPending: false, error: httpError(409, 'PLACEMENT.ENTRY_VERSION.STALE') };
    render(<AttestEntryDialog open entry={entry} onClose={vi.fn()} onReload={onReload} />);
    expect(screen.getByRole('alert')).toHaveTextContent(/changed after you loaded it/);
    expect(screen.getByRole('button', { name: 'Attest version 3' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Reload' }));
    expect(onReload).toHaveBeenCalled();
  });

  it('correction keeps prior attribution: the superseded chain is listed newest first', () => {
    const rows = [
      { id: 'e2', entry_version: 1, entry_date: '2026-11-02', activities_description: 'v-new', supersedes_id: 'e1' },
      { id: 'e1', entry_version: 1, entry_date: '2026-11-02', activities_description: 'v-mid', supersedes_id: 'e0' },
      { id: 'e0', entry_version: 2, entry_date: '2026-11-02', activities_description: 'v-old', supersedes_id: null },
    ];
    expect(correctionChain(rows, 'e2').map((r) => r.id)).toEqual(['e1', 'e0']);
    hookState['claim:e2'] = claim('claimed');
    hookState['claim:e1'] = { isLoading: false, data: { ...claim('superseded').data, entry_id: 'e1', entry_version: 1, supervisor_attested: true } };
    hookState['claim:e0'] = { isLoading: false, data: { ...claim('superseded').data, entry_id: 'e0', entry_version: 2 } };
    render(<SupervisorEntryCard entry={entry} ctx={ctx({ historyRows: rows })} />);
    fireEvent.click(screen.getByRole('button', { name: /Show 2 earlier versions/ }));
    expect(screen.getByTestId('prior-attribution-e1')).toHaveTextContent(/attested by a supervisor/);
    expect(screen.getByText(/Attestations on earlier versions do not count/)).toBeInTheDocument();
  });
});

describe('US-92.4 BP-BLUEPRINT-0623-FRESH021-AC-002 outage keeps claims pending; dispute never approves by timeout', () => {
  it('an employer outage shows pending claims as pending and unverified', () => {
    render(<ClaimStateChip state="claimed" entry={entry} employerOutage />);
    expect(screen.getByTestId('employer-outage-chip')).toHaveTextContent('Pending: employer outage (unverified)');
  });

  it('a disputed entry cannot be attested and states why', () => {
    hookState['claim:e2'] = claim('disputed', { open_dispute_id: 'd1' });
    render(<SupervisorEntryCard entry={entry} ctx={ctx()} />);
    expect(screen.getByTestId('claim-state-chip')).toHaveTextContent('Disputed');
    expect(screen.getByRole('button', { name: 'Attest version 3' })).toBeDisabled();
    expect(screen.getByTestId('attest-block-reason')).toHaveTextContent(/disputed version cannot be attested/);
  });

  it('resolving a dispute has no default outcome', () => {
    render(<ResolveDisputeDialog open disputeId="d1" onClose={vi.fn()} onReload={vi.fn()} />);
    fireEvent.change(screen.getByLabelText(/Reason/), { target: { value: 'Checked with site' } });
    expect(screen.getByRole('button', { name: 'Record decision' })).toBeDisabled();
    fireEvent.click(screen.getByLabelText(/Dismiss/));
    fireEvent.click(screen.getByRole('button', { name: 'Record decision' }));
    expect(mutate.mock.calls[0][0]).toMatchObject({ disputeId: 'd1', outcome: 'dismissed' });
  });

  it('a replaced supervisor sees authority ended plainly and cannot retry', () => {
    hookState.attest = { mutate, isPending: false, error: httpError(403, 'PLACEMENT.SUPERVISOR.NOT_CURRENT') };
    render(<AttestEntryDialog open entry={entry} onClose={vi.fn()} onReload={vi.fn()} />);
    expect(screen.getByRole('alert')).toHaveTextContent(/supervisor authority for this placement has ended/);
    expect(screen.getByLabelText(/Attestation statement/)).toBeDisabled();
  });

  it('a suspended site stops attestation', () => {
    expect(
      attestBlockReason({ stopped: true, claimState: 'claimed', claimVersion: 3, entryVersion: 3, counted: 0 }),
    ).toMatch(/stopped/);
  });
});
