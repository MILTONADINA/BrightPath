/** G5.2 / INV-VERIFY-191: transport-driven receipts, never optimistic signatures. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { PublicationPolicySection } from './PublicationPolicySection';
import type { PublicationPolicy } from '@/lib/api/academic-publication/policy';

const transport = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: transport }));
const body = { moderation_required: false, appeal_enabled: false, appeal_window_days: null,
  appeal_evidence_minimum: null, bulk_attendance_enabled: false, bulk_grade_draft_enabled: false };
const draft: PublicationPolicy = { ...body, id: 'draft-17', version: 17, signed_at: null,
  signed_by: null, superseded_at: null };
const signed: PublicationPolicy = { ...draft, signed_at: '2026-12-21T22:00:00Z', signed_by: 'admin-1' };
const get = transport.get;
const post = transport.post;
function answered(status: number, code = 'SERVER.UNAVAILABLE') {
  return { response: { status, data: { error: { code, message: 'Server refused request' } } } };
}
/** The server's pending-draft answer (PPS-4) for a reader who did not draft it. */
const awaiting = { ...draft, drafted_by: 'admin-2', drafted_by_you: false };
type Pending = typeof awaiting | null;
function answer(policy: PublicationPolicy | null, pending: Pending) {
  return async (url: string) => {
    if (url.endsWith('/template')) return { data: { template: true, ...body } };
    return { data: url.endsWith('/drafts/pending') ? { draft: pending } : { policy } };
  };
}
function mount(policy: PublicationPolicy | null = null, pending: Pending = null, read = answer(policy, pending)) {
  get.mockImplementation(read);
  const cache = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  return render(<QueryClientProvider client={cache}><PublicationPolicySection organizationId="school-1" /></QueryClientProvider>);
}
async function loadTemplate() {
  await waitFor(() => expect(screen.getByRole('button', { name: 'Load template as prefill' })).toBeEnabled());
  fireEvent.click(screen.getByRole('button', { name: 'Load template as prefill' }));
  await screen.findByRole('button', { name: 'Save publication policy draft' });
}
async function confirmSign() {
  fireEvent.click(await screen.findByRole('button', { name: 'Review and sign draft version 17' }));
  const dialog = await screen.findByRole('dialog');
  fireEvent.click(within(dialog).getByRole('button', { name: 'Confirm signature' }));
}
beforeEach(() => { vi.clearAllMocks(); post.mockResolvedValue({ data: draft }); });
afterEach(cleanup);

describe('publication policy receipts', () => {
  it('shows the unsigned call to action; template prefill never establishes a signature', async () => {
    mount();
    await screen.findByText(/No signed policy: grade entry is disabled/);
    await loadTemplate();
    expect(post).not.toHaveBeenCalled();
    expect(screen.queryByText(/Current signed publication policy:/)).not.toBeInTheDocument();
    expect(get).toHaveBeenCalledWith('/academic-publication/policy/current');
    expect(get).toHaveBeenCalledWith('/academic-publication/policy/template');
  });

  it('shows the current signed version, date, signer and policy body from the server', async () => {
    mount(signed);
    expect(await screen.findByText(/Current signed publication policy: version 17, signed at/)).toHaveTextContent(signed.signed_at!);
    expect(screen.getByText(/Current signed publication policy:/)).toHaveTextContent('admin-1');
    expect(screen.getByText(/"bulk_grade_draft_enabled": false/)).toBeInTheDocument();
  });

  it('the drafter saves a draft and is never offered its signature (PPS-2)', async () => {
    mount();
    await loadTemplate();
    fireEvent.click(screen.getByRole('checkbox', { name: 'Allow bulk grade drafts' }));
    get.mockImplementation(answer(null, { ...awaiting, drafted_by: 'admin-1', drafted_by_you: true }));
    fireEvent.click(screen.getByRole('button', { name: 'Save publication policy draft' }));
    expect(await screen.findByText(/You drafted version 17\. A second holder at this school must sign it\./)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Review and sign draft/ })).not.toBeInTheDocument();
    expect(post.mock.calls).toEqual([['/academic-publication/policy/drafts', { ...body, bulk_grade_draft_enabled: true },
      { headers: { 'Idempotency-Key': expect.any(String) } }]]);
  });

  it('a second holder reviews the pending draft and signs only after deliberate confirmation and receipt', async () => {
    let resolveSign: (value: { data: PublicationPolicy }) => void = () => { throw new Error('not initialized'); };
    post.mockImplementationOnce(() => new Promise((resolve) => { resolveSign = resolve; }));
    mount(null, awaiting);
    fireEvent.click(await screen.findByRole('button', { name: 'Review and sign draft version 17' }));
    expect(screen.getByRole('dialog')).toHaveTextContent('"bulk_grade_draft_enabled": false');
    expect(post).not.toHaveBeenCalled();
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    await confirmSign();
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    expect(post.mock.calls[0]).toEqual(['/academic-publication/policy/drafts/draft-17/sign', {},
      { headers: { 'Idempotency-Key': expect.any(String) } }]);
    expect(get).toHaveBeenCalledWith('/academic-publication/policy/drafts/pending');
    expect(screen.queryByText(/Current signed publication policy:/)).not.toBeInTheDocument();
    get.mockImplementation(answer(signed, null));
    await act(async () => resolveSign({ data: signed }));
    expect(await screen.findByText('Publication policy version 17 signed.')).toBeInTheDocument();
    expect(screen.getByText(/Current signed publication policy:/)).toHaveTextContent('admin-1');
  });

  it.each([
    ['a failed read', answered(503), 'Could not load. Try again.'],
    ['a release that does not offer it', answered(404, 'RELEASE.OPERATION.DISABLED'),
      "This is not available in your school's release."],
    ['an unavailable release authority', answered(503, 'RELEASE_AUTHORITY_UNAVAILABLE'),
      "This is not available in your school's release."],
  ])('%s of the pending draft is never shown as no draft', async (_label, error, copy) => {
    mount(null, null, async (url: string) => {
      if (url.endsWith('/drafts/pending')) throw error;
      return { data: { policy: null } };
    });
    expect(await screen.findByText(copy)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Review and sign draft/ })).not.toBeInTheDocument();
  });

  it('a stale refused sign shows its code and remains unsigned without a repeat', async () => {
    post.mockRejectedValueOnce(answered(409, 'ACADEMIC.POLICY.CONFLICT'));
    mount(null, awaiting); await confirmSign();
    expect(await screen.findByText(/Refused: ACADEMIC.POLICY.CONFLICT/)).toHaveTextContent('draft is stale');
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(screen.getByRole('button', { name: 'Review and sign draft version 17' })).toBeDisabled();
    expect(screen.getByText(/No signed policy: grade entry is disabled/)).toBeInTheDocument();
    expect(screen.queryByText(/Current signed publication policy:/)).not.toBeInTheDocument();
    expect(post).toHaveBeenCalledTimes(1);
  });

  for (const action of ['draft', 'sign'] as const) {
    it.each([
      ['5xx', answered(503)], ['408', answered(408)], ['lost answer', new Error('Network Error')],
    ])(`${action} %s is indeterminate and freezes the attempt, never reports signed or retries`, async (_label, error) => {
      post.mockRejectedValueOnce(error);
      mount(null, action === 'sign' ? awaiting : null);
      if (action === 'sign') { await confirmSign(); }
      else { await loadTemplate(); fireEvent.click(screen.getByRole('button', { name: 'Save publication policy draft' })); }
      await screen.findByText(/Outcome indeterminate:/);
      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
      const references = screen.getByText(/Unresolved attempt:/).textContent;
      const calls = post.mock.calls.length;
      expect(screen.queryByText(/Current signed publication policy:/)).not.toBeInTheDocument();
      if (action === 'draft') expect(screen.getByRole('checkbox', { name: 'Allow bulk grade drafts' })).toBeDisabled();
      else expect(screen.getByRole('button', { name: 'Load template as prefill' })).toBeDisabled();
      fireEvent.click(screen.getByRole('button', { name: 'Reload signed policy' }));
      await waitFor(() => expect(get.mock.calls.length).toBeGreaterThan(2));
      expect(screen.getByText(/Unresolved attempt:/).textContent).toBe(references);
      expect(screen.getByRole('button', { name: action === 'sign' ? 'Review and sign draft version 17' : 'Save publication policy draft' })).toBeDisabled();
      expect(post).toHaveBeenCalledTimes(calls);
    });
  }

  it('does not treat an unsigned sign response as a signature receipt', async () => {
    mount(null, awaiting); await confirmSign();
    await screen.findByText(/Outcome indeterminate:/);
    expect(screen.queryByText(/Current signed publication policy:/)).not.toBeInTheDocument();
  });

  it('a malformed draft receipt is indeterminate, not an invented draft id', async () => {
    post.mockResolvedValueOnce({ data: { version: 17 } });
    mount(); await loadTemplate();
    fireEvent.click(screen.getByRole('button', { name: 'Save publication policy draft' }));
    await screen.findByText(/Outcome indeterminate:/);
    expect(screen.queryByRole('button', { name: /Review and sign draft/ })).not.toBeInTheDocument();
    expect(screen.getByText(/Unresolved attempt:/)).toHaveTextContent('id not received');
    expect(screen.getByRole('button', { name: 'Save publication policy draft' })).toBeDisabled();
  });

  it('read refusal never becomes an unsigned state or enables a write', async () => {
    mount();
    get.mockRejectedValue(answered(403, 'ACADEMIC.CAPABILITY.NOT_GRANTED'));
    // The initial response may already be in flight; explicitly exercise the failed read.
    fireEvent.click(screen.getByRole('button', { name: 'Reload signed policy' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Reload signed policy' })).toBeEnabled());
    fireEvent.click(screen.getByRole('button', { name: 'Reload signed policy' }));
    await screen.findByText(/Signed policy could not be loaded/);
    expect(screen.queryByText(/No signed policy: grade entry is disabled/)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Load template as prefill' })).toBeDisabled();
    expect(post).not.toHaveBeenCalled();
  });
});
