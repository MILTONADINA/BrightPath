/**
 * US-64.4 (BP-BLUEPRINT-0656-001): lateness is recorded and shown as facts, never as a
 * penalty or misconduct label; review and extension are typed, idempotent mutations.
 * Written, not run (owner order 2026-11-10).
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactElement } from 'react';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: api }));

import { LatenessFactsPanel } from './LatenessFactsPanel';
import { LatenessReviewDialog } from './LatenessReviewDialog';
import { ExtensionGrantDialog } from './ExtensionGrantDialog';
import type { JourneyLatenessFactVersion } from '@/hooks/queries/useLmsAssignmentJourneyLateness';

const ATTEMPT = '00000000-0000-4000-8000-00000000000c';
const ASSIGNMENT = '00000000-0000-4000-8000-00000000000a';
const STUDENT = '00000000-0000-4000-8000-000000000008';
const FORBIDDEN_WORDS = /penalt|deduct|misconduct|cheat|dishonest|plagiar/i;

const original: JourneyLatenessFactVersion = {
  factVersion: 1,
  receiptAt: '2026-11-10T11:05:09.000Z',
  schoolLocalReceipt: '2026-11-10T14:05:09 Africa/Nairobi',
  versionId: '00000000-0000-4000-8000-0000000000a1',
  versionNo: 3,
  extensionVersion: null,
  classification: 'REVIEW_REQUIRED',
  reviewState: 'OPEN',
  reviewOutcome: null,
  reasonCode: null,
  recordedAt: '2026-11-10T11:05:10.000Z',
};
const rederived: JourneyLatenessFactVersion = {
  ...original,
  factVersion: 2,
  extensionVersion: 1,
  classification: 'WITHIN_EXTENSION',
  reviewState: 'OPEN',
  recordedAt: '2026-11-11T08:00:00.000Z',
};

function renderWithClient(ui: ReactElement) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

describe('US-64.4 lateness facts, typed review and extension', () => {
  beforeEach(() => {
    api.get.mockReset();
    api.post.mockReset();
    Object.defineProperty(navigator, 'onLine', { configurable: true, value: true });
  });

  it('US-64.4 shows every fact version newest first with the original kept and no penalty wording', async () => {
    api.get.mockResolvedValue({ data: { data: [original, rederived], nextCursor: null } });
    const onReview = vi.fn();
    const { container } = renderWithClient(<LatenessFactsPanel attemptId={ATTEMPT} learnerName="Amina Okoro" onReview={onReview} />);

    expect(await screen.findByText('Fact version 2 (in force)')).toBeInTheDocument();
    expect(screen.getByText('Fact version 1 (original kept)')).toBeInTheDocument();
    expect(api.get).toHaveBeenCalledWith(`/assignments/lateness/${ATTEMPT}/facts`, { params: { limit: 100 } });
    expect(screen.getAllByText('2026-11-10T14:05:09 Africa/Nairobi')).toHaveLength(2);
    expect(screen.getAllByText('Version 3')).toHaveLength(2);
    expect(screen.getByText('Extension version 1')).toBeInTheDocument();
    expect(screen.getByText('None')).toBeInTheDocument();
    expect(screen.getByText('Within extension')).toBeInTheDocument();
    expect(screen.getByText('Needs review')).toBeInTheDocument();
    expect(container.textContent ?? '').not.toMatch(FORBIDDEN_WORDS);

    fireEvent.click(screen.getByRole('button', { name: 'Record review outcome' }));
    expect(onReview).toHaveBeenCalledWith(rederived);
    expect(api.post).not.toHaveBeenCalled();
  });

  it('US-64.4 shows loading, empty, denied and offline states', async () => {
    let resolve: (v: unknown) => void = () => undefined;
    api.get.mockReturnValueOnce(new Promise((r) => { resolve = r; }));
    const first = renderWithClient(<LatenessFactsPanel attemptId={ATTEMPT} />);
    expect(screen.getByRole('status', { name: 'Loading lateness facts' })).toBeInTheDocument();
    resolve({ data: { data: [], nextCursor: null } });
    expect(await screen.findByText('No lateness facts recorded yet')).toBeInTheDocument();
    first.unmount();

    api.get.mockRejectedValueOnce({ response: { status: 403, data: { error: { code: 'LMS.ASSIGNMENT.CAPABILITY_REQUIRED' } } } });
    const second = renderWithClient(<LatenessFactsPanel attemptId={ATTEMPT} />);
    expect(await screen.findByText('You are not assigned to this class.')).toBeInTheDocument();
    second.unmount();

    api.get.mockClear();
    Object.defineProperty(navigator, 'onLine', { configurable: true, value: false });
    renderWithClient(<LatenessFactsPanel attemptId={ATTEMPT} />);
    expect(screen.getByText('You are offline')).toBeInTheDocument();
    expect(api.get).not.toHaveBeenCalled();
  });

  it('US-64.4 review sends a typed outcome with intent_id equal to the Idempotency-Key', async () => {
    api.post.mockResolvedValue({ status: 201, data: { factVersion: 3, classification: 'WITHIN_EXTENSION', reviewState: 'REVIEWED', reviewOutcome: 'ACCEPT_WITH_EXTENSION' } });
    renderWithClient(<LatenessReviewDialog open attemptId={ATTEMPT} learnerName="Amina Okoro" fact={rederived} onClose={vi.fn()} />);

    fireEvent.click(screen.getByLabelText(/Accept under an extension/));
    fireEvent.change(screen.getByLabelText(/Reason code/), { target: { value: 'school_reason_1' } });
    fireEvent.click(screen.getByRole('button', { name: 'Record outcome' }));

    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(1));
    const [url, body, config] = api.post.mock.calls[0];
    expect(url).toBe(`/assignments/lateness/${ATTEMPT}/review`);
    expect(body).toEqual({ intent_id: expect.any(String), outcome: 'ACCEPT_WITH_EXTENSION', reasonCode: 'SCHOOL_REASON_1', factVersion: 2 });
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
    expect(await screen.findByText('Review recorded')).toBeInTheDocument();
  });

  it('US-64.4 APPLY_POLICY shows the server refusal (no approved policy) and never a penalty label', async () => {
    api.post.mockRejectedValue({ response: { status: 409, data: { error: { code: 'LMS.ASSIGNMENT.POLICY_REQUIRED' } } } });
    renderWithClient(<LatenessReviewDialog open attemptId={ATTEMPT} learnerName="Amina Okoro" fact={original} onClose={vi.fn()} />);

    fireEvent.click(screen.getByLabelText(/Apply the school assessment policy/));
    fireEvent.change(screen.getByLabelText(/Reason code/), { target: { value: 'POLICY_CHECK' } });
    fireEvent.click(screen.getByRole('button', { name: 'Record outcome' }));

    expect(await screen.findByText('No approved policy')).toBeInTheDocument();
    expect(api.post.mock.calls[0][1]).toMatchObject({ outcome: 'APPLY_POLICY', factVersion: 1 });
    expect(document.body.textContent ?? '').not.toMatch(FORBIDDEN_WORDS);
  });

  it('US-64.4 extension grant sends studentRef, dueInstant and reasonCode with one idempotent intent', async () => {
    api.post.mockResolvedValue({ status: 201, data: { extensionId: 'e1', version: 1, dueAt: '2026-11-12T12:00:00.000Z' } });
    renderWithClient(
      <ExtensionGrantDialog open assignmentId={ASSIGNMENT} studentRef={STUDENT} learnerName="Amina Okoro" timeZone="Africa/Nairobi" onClose={vi.fn()} />,
    );
    // The opaque learner reference is used on the wire but never shown.
    expect(screen.queryByText(STUDENT)).toBeNull();

    fireEvent.change(screen.getByLabelText(/New due time/), { target: { value: '2026-11-12T15:00' } });
    fireEvent.change(screen.getByLabelText(/Reason code/), { target: { value: 'ACCOMMODATION_A' } });
    fireEvent.click(screen.getByRole('button', { name: 'Grant extension' }));

    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(1));
    const [url, body, config] = api.post.mock.calls[0];
    expect(url).toBe(`/assignments/${ASSIGNMENT}/extensions`);
    expect(body).toEqual({
      intent_id: expect.any(String),
      studentRef: STUDENT,
      dueInstant: new Date('2026-11-12T15:00').toISOString(),
      reasonCode: 'ACCOMMODATION_A',
    });
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
    expect(await screen.findByText('Extension granted')).toBeInTheDocument();
  });

  it('US-64.4 offline review saves nothing', () => {
    Object.defineProperty(navigator, 'onLine', { configurable: true, value: false });
    renderWithClient(<LatenessReviewDialog open attemptId={ATTEMPT} learnerName="Amina Okoro" fact={original} onClose={vi.fn()} />);
    expect(screen.getByText('You are offline')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Record outcome' })).toBeDisabled();
    expect(api.post).not.toHaveBeenCalled();
  });
});
