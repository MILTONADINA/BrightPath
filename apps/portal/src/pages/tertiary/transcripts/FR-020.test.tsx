/**
 * FR-020 (BP-BLUEPRINT-0588-001): any fee is a separately approved exact-money obligation
 * (exact decimal with currency, never a Boolean fee_paid) and never silently denies an
 * otherwise protected access right.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: api }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' } }) }));

import { fetchTranscriptQueue } from '@/lib/api/transcript-issuance';
import { TranscriptRequestCard } from './TranscriptRequestCard';
import { feeObligationText } from './transcript-labels';
import { QUEUE_ROW, renderWithQuery } from './transcript-test-utils';

const FEE = {
  id: 'f1',
  request_id: QUEUE_ROW.id,
  amount: '500.10',
  currency: 'KES',
  minor_unit_exponent: 2,
  schedule_version: 2,
  recorded_at: '2026-06-01T00:00:00.000Z',
};

const NO_ABILITIES = { canPrepare: false, canIssue: false, canRetrieve: false };

describe('FR-020 exact-money fee obligation', () => {
  beforeEach(() => {
    api.get.mockReset();
  });

  it('renders the decimal string and currency exactly, with no float arithmetic', () => {
    expect(feeObligationText(FEE)).toBe('KES 500.10 (schedule v2)');
    expect(feeObligationText({ ...FEE, amount: '0.10', currency: 'NGN' })).toBe('NGN 0.10 (schedule v2)');
    expect(feeObligationText(null)).toBe('No fee obligation recorded');
  });

  it('never carries the legacy Boolean fee_paid into the queue', async () => {
    api.get.mockResolvedValue({ data: [QUEUE_ROW] });
    const [row] = await fetchTranscriptQueue();
    expect(row).not.toHaveProperty('fee_paid');
    expect(api.get).toHaveBeenCalledWith('/university/registrar/transcripts');
  });

  it('shows the current obligation from the fee route and that it never blocks a protected right', async () => {
    api.get.mockResolvedValueOnce({ data: [QUEUE_ROW] });
    const [request] = await fetchTranscriptQueue();
    api.get.mockResolvedValue({ data: FEE });
    renderWithQuery(<TranscriptRequestCard request={request} abilities={NO_ABILITIES} isOnline />);
    expect(await screen.findByText('Fee: KES 500.10 (schedule v2)')).toBeInTheDocument();
    expect(screen.getByText('A fee never blocks access the learner is otherwise entitled to.')).toBeInTheDocument();
    expect(api.get).toHaveBeenCalledWith(`/grades/transcript-requests/${QUEUE_ROW.id}/fee-obligations/current`);
  });

  it('says when no fee obligation exists instead of implying paid or unpaid', async () => {
    api.get.mockResolvedValueOnce({ data: [QUEUE_ROW] });
    const [request] = await fetchTranscriptQueue();
    api.get.mockResolvedValue({ data: null });
    renderWithQuery(<TranscriptRequestCard request={request} abilities={NO_ABILITIES} isOnline />);
    expect(await screen.findByText('Fee: No fee obligation recorded')).toBeInTheDocument();
    expect(screen.queryByText(/paid/i)).toBeNull();
  });
});
