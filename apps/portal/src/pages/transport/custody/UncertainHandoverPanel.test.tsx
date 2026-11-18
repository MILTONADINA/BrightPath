/**
 * Feature 38 row US-38.5 (BP-TRANSPORT-ALIGHT-001, FR-002, O-38-6): the
 * officer's uncertain-handover panel. An uncertain handover stays visible
 * after a failed or replayed resolve until the server's manifest stops
 * reporting it; the Resolve action is denied by default; no "safe" wording.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), patch: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: api }));

import { UncertainHandoverPanel } from './UncertainHandoverPanel';

const TRIP = '22222222-2222-4222-8222-222222222222';
const LEARNER = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const EVENT = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee';
const GRANTED = ['transport.handover.resolve'];
const SAFETY_CLAIM = /\b(?:safe|safely|all\s+(?:children\s+)?aboard|finding|confirmed safe)\b/i;

function wrap(ui: ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

function manifest(state: string, uncertainEventId?: string) {
  return {
    data: {
      tripId: TRIP, tripDate: '2026-11-12',
      learners: [{ studentId: LEARNER, name: 'Amina Wanjiru', admissionNumber: 'ADM-1', state, ...(uncertainEventId ? { uncertainEventId } : {}) }],
      counts: { total: 1, assigned: 0, boarded: 0, alighted: state === 'alighted' ? 1 : 0, uncertain: state === 'uncertain' ? 1 : 0 },
      progressText: '1 of 1 learners recorded', physicalHeadcountRequired: true,
      headcountPrompt: 'Check the children on board yourself.', overCapacity: false,
    },
  };
}

async function openAndFill() {
  fireEvent.click(await screen.findByRole('button', { name: 'Resolve' }));
  fireEvent.change(screen.getByLabelText('Reason'), { target: { value: 'Guardian confirmed by phone call-back to the school office' } });
  fireEvent.change(screen.getByLabelText('Recipient verification reference'), { target: { value: 'VER-77' } });
}

describe('US-38.5 uncertain handover resolution (portal)', () => {
  beforeEach(() => { api.get.mockReset(); api.post.mockReset(); });

  it('keeps the uncertain handover visible after a failed resolve and reuses the resolution id on retry', async () => {
    api.get.mockResolvedValue(manifest('uncertain', EVENT));
    api.post
      .mockRejectedValueOnce({ request: {} })
      .mockRejectedValueOnce({ response: { status: 409, data: { error: { code: 'TRANSPORT.HANDOVER.UNVERIFIED' } } } });
    wrap(<UncertainHandoverPanel tripId={TRIP} grantedCapabilities={GRANTED} />);

    await openAndFill();
    fireEvent.click(screen.getByRole('button', { name: 'Record resolution' }));
    await screen.findByTestId('transport-manual-procedure');
    expect(screen.getByTestId(`uncertain-${LEARNER}`)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Record resolution' }));
    await screen.findByText(/Not resolved \(TRANSPORT\.HANDOVER\.UNVERIFIED\)/);
    expect(screen.getByTestId(`uncertain-${LEARNER}`)).toBeTruthy();

    const [first, second] = api.post.mock.calls;
    expect(first[0]).toBe(`/transport/trips/${TRIP}/handovers/${EVENT}/resolutions`);
    expect(first[1]).toMatchObject({ reason: 'Guardian confirmed by phone call-back to the school office', verification_ref: 'VER-77' });
    expect(first[1].resolution_id).toMatch(/^[0-9a-f-]{36}$/);
    expect(second[1].resolution_id).toBe(first[1].resolution_id);
    expect(document.body.textContent ?? '').not.toMatch(SAFETY_CLAIM);
  });

  it('keeps the row after a replayed resolve until the server manifest stops reporting it uncertain', async () => {
    api.get
      .mockResolvedValueOnce(manifest('uncertain', EVENT))
      .mockResolvedValueOnce(manifest('uncertain', EVENT));
    const replay = { data: { event: { id: 'r1', tripId: TRIP, studentId: LEARNER, kind: 'uncertain_resolved', capturedAt: '2026-11-12T07:00:00Z', resolvesEventId: EVENT }, state: 'alighted', duplicate: true } };
    api.post.mockResolvedValueOnce({ data: { event: { id: 'x', kind: 'uncertain' }, state: 'alighted', duplicate: true } }).mockResolvedValueOnce(replay);
    wrap(<UncertainHandoverPanel tripId={TRIP} grantedCapabilities={GRANTED} />);

    await openAndFill();
    // A reply that is not the appended resolution for this event confirms nothing.
    fireEvent.click(screen.getByRole('button', { name: 'Record resolution' }));
    await screen.findByTestId('transport-manual-procedure');
    expect(screen.getByTestId(`uncertain-${LEARNER}`)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Record resolution' }));
    await waitFor(() => expect(api.get).toHaveBeenCalledTimes(2));
    // The refetched manifest still says uncertain: the row stays.
    expect(screen.getByTestId(`uncertain-${LEARNER}`)).toBeTruthy();
    expect(api.post.mock.calls[1][1].resolution_id).toBe(api.post.mock.calls[0][1].resolution_id);
    expect(document.body.textContent ?? '').not.toMatch(SAFETY_CLAIM);
  });

  it('renders no Resolve action without an explicit transport.handover.resolve grant', async () => {
    api.get.mockResolvedValue(manifest('uncertain', EVENT));
    wrap(<UncertainHandoverPanel tripId={TRIP} />);
    await screen.findByTestId(`uncertain-${LEARNER}`);
    expect(screen.queryByRole('button', { name: 'Resolve' })).toBeNull();
    expect(api.post).not.toHaveBeenCalled();
  });

  it('shows a neutral refusal on 403 and keeps the handover uncertain', async () => {
    api.get.mockResolvedValue(manifest('uncertain', EVENT));
    api.post.mockRejectedValueOnce({ response: { status: 403, data: { error: { code: 'TRANSPORT.ACTOR.NOT_AUTHORIZED' } } } });
    wrap(<UncertainHandoverPanel tripId={TRIP} grantedCapabilities={GRANTED} />);
    await openAndFill();
    fireEvent.click(screen.getByRole('button', { name: 'Record resolution' }));
    await screen.findByText('You are not able to resolve this handover.');
    expect(screen.getByTestId(`uncertain-${LEARNER}`)).toBeTruthy();
  });

  it('keeps the action disabled when the manifest carries no uncertain event id', async () => {
    api.get.mockResolvedValue(manifest('uncertain'));
    wrap(<UncertainHandoverPanel tripId={TRIP} grantedCapabilities={GRANTED} />);
    await openAndFill();
    expect((screen.getByRole('button', { name: 'Record resolution' }) as HTMLButtonElement).disabled).toBe(true);
    expect(api.post).not.toHaveBeenCalled();
  });
});
