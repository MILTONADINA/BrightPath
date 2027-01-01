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
function mount(policy: PublicationPolicy | null = null) {
  get.mockImplementation(async (url: string) => ({ data: url.endsWith('/template') ? { template: true, ...body } : { policy } }));
  const cache = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  return render(<QueryClientProvider client={cache}><PublicationPolicySection organizationId="school-1" /></QueryClientProvider>);
}
async function loadTemplate() {
  await waitFor(() => expect(screen.getByRole('button', { name: 'Load template as prefill' })).toBeEnabled());
  fireEvent.click(screen.getByRole('button', { name: 'Load template as prefill' }));
  await screen.findByRole('button', { name: 'Save publication policy draft' });
}
async function saveDraft() {
  await loadTemplate();
  fireEvent.click(screen.getByRole('button', { name: 'Save publication policy draft' }));
  await screen.findByRole('button', { name: 'Review and sign draft version 17' });
}
async function confirmSign() {
  fireEvent.click(screen.getByRole('button', { name: 'Review and sign draft version 17' }));
  const dialog = await screen.findByRole('dialog');
  fireEvent.click(within(dialog).getByRole('button', { name: 'Confirm signature' }));
}
beforeEach(() => { vi.clearAllMocks(); post.mockResolvedValue({ data: draft }); });
afterEach(cleanup);

describe('publication policy receipts', () => {
  it('refreshes unsigned drafts after remount and reload and removes the signed offer', async () => {
    const cache = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } });
    let latest: PublicationPolicy | null = draft;
    get.mockImplementation(async (url: string) => ({ data: { policy: url.endsWith('/open') ? latest : null } }));
    const page = <QueryClientProvider client={cache}><PublicationPolicySection organizationId="school-1" /></QueryClientProvider>;
    const first = render(page);
    await screen.findByText('Open unsigned draft version 17');
    first.unmount();
    latest = { ...draft, id: 'draft-18', version: 18 };
    render(page);
    expect(screen.queryByText('Open unsigned draft version 17')).toBeNull();
    await screen.findByText('Open unsigned draft version 18');
    latest = { ...draft, id: 'draft-19', version: 19 };
    fireEvent.click(screen.getByText('Reload signed policy'));
    fireEvent.click(await screen.findByText('Open unsigned draft version 19'));
    fireEvent.click(await screen.findByText('Review and sign draft version 19'));
    post.mockResolvedValueOnce({ data: { ...signed, ...latest, signed_at: signed.signed_at, signed_by: signed.signed_by } });
    latest = null;
    fireEvent.click(await screen.findByText('Confirm signature'));
    await screen.findByText('Publication policy version 19 signed.');
    expect(screen.queryByText(/Open unsigned draft/)).toBeNull();
  });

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

  it('draft then sign sends the server id in order only after deliberate confirmation and receipt', async () => {
    let resolveSign: (value: { data: PublicationPolicy }) => void = () => { throw new Error('not initialized'); };
    post.mockResolvedValueOnce({ data: draft }).mockImplementationOnce(() => new Promise((resolve) => { resolveSign = resolve; }));
    mount();
    await loadTemplate();
    fireEvent.click(screen.getByRole('checkbox', { name: 'Allow bulk grade drafts' }));
    fireEvent.click(screen.getByRole('button', { name: 'Save publication policy draft' }));
    await screen.findByRole('button', { name: 'Review and sign draft version 17' });
    expect(post).toHaveBeenCalledTimes(1);
    expect(post.mock.calls[0]).toEqual(['/academic-publication/policy/drafts', { ...body, bulk_grade_draft_enabled: true },
      { headers: { 'Idempotency-Key': expect.any(String) } }]);
    fireEvent.click(screen.getByRole('button', { name: 'Review and sign draft version 17' }));
    expect(post).toHaveBeenCalledTimes(1);
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(post).toHaveBeenCalledTimes(1);
    await confirmSign();
    await waitFor(() => expect(post).toHaveBeenCalledTimes(2));
    expect(post.mock.calls[1]).toEqual(['/academic-publication/policy/drafts/draft-17/sign', {},
      { headers: { 'Idempotency-Key': expect.any(String) } }]);
    expect(post.mock.calls[1][2]).not.toEqual(post.mock.calls[0][2]);
    expect(screen.queryByText(/Current signed publication policy:/)).not.toBeInTheDocument();
    await act(async () => resolveSign({ data: signed }));
    expect(await screen.findByText('Publication policy version 17 signed.')).toBeInTheDocument();
    expect(screen.getByText(/Current signed publication policy:/)).toHaveTextContent('admin-1');
  });

  it('a stale refused sign shows its code and remains unsigned without a repeat', async () => {
    post.mockResolvedValueOnce({ data: draft }).mockRejectedValueOnce(answered(409, 'ACADEMIC.POLICY.CONFLICT'));
    mount(); await saveDraft(); await confirmSign();
    expect(await screen.findByText(/Refused: ACADEMIC.POLICY.CONFLICT/)).toHaveTextContent('draft is stale');
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(screen.getByRole('button', { name: 'Review and sign draft version 17' })).toBeDisabled();
    expect(screen.getByText(/No signed policy: grade entry is disabled/)).toBeInTheDocument();
    expect(screen.queryByText(/Current signed publication policy:/)).not.toBeInTheDocument();
    expect(post).toHaveBeenCalledTimes(2);
  });

  for (const action of ['draft', 'sign'] as const) {
    it.each([
      ['5xx', answered(503)], ['408', answered(408)], ['lost answer', new Error('Network Error')],
    ])(`${action} %s is indeterminate and freezes the attempt, never reports signed or retries`, async (_label, error) => {
      if (action === 'sign') post.mockResolvedValueOnce({ data: draft }).mockRejectedValueOnce(error);
      else post.mockRejectedValueOnce(error);
      mount();
      if (action === 'sign') { await saveDraft(); await confirmSign(); }
      else { await loadTemplate(); fireEvent.click(screen.getByRole('button', { name: 'Save publication policy draft' })); }
      await screen.findByText(/Outcome indeterminate:/);
      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
      const references = screen.getByText(/Unresolved attempt:/).textContent;
      const calls = post.mock.calls.length;
      expect(screen.queryByText(/Current signed publication policy:/)).not.toBeInTheDocument();
      expect(screen.getByRole('checkbox', { name: 'Allow bulk grade drafts' })).toBeDisabled();
      fireEvent.click(screen.getByRole('button', { name: 'Reload signed policy' }));
      await waitFor(() => expect(get.mock.calls.length).toBeGreaterThan(2));
      expect(screen.getByText(/Unresolved attempt:/).textContent).toBe(references);
      expect(screen.getByRole('button', { name: action === 'sign' ? 'Review and sign draft version 17' : 'Save publication policy draft' })).toBeDisabled();
      expect(post).toHaveBeenCalledTimes(calls);
    });
  }

  it('does not treat an unsigned sign response as a signature receipt', async () => {
    mount(); await saveDraft(); await confirmSign();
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
