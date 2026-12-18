/**
 * G5.2 / INV-VERIFY-191 (tenancy lifecycle, feature 36): every lifecycle
 * write reports its failure through `saveFailureMessage`. Driven through the
 * school rename dialog (BP-SCHOOL-RENAME-001): no saved version before the
 * 2xx; no answer, an abort, a 408 or any 5xx without a known code says "We
 * could not confirm whether this was saved" (never "This was not saved.
 * Nothing changed.") and the retry reuses the intent id and Idempotency-Key;
 * a coded 409 version conflict is a refusal and the resubmit is a new intent.
 * Real dialog and API client; only the HTTP client is mocked.
 */
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const api = vi.hoisted(() => ({ backendApi: { post: vi.fn(), get: vi.fn() } }));
vi.mock('@/lib/backend-api', () => api);

import SchoolRenameDialog from '@/pages/tenancy-lifecycle/organization/SchoolRenameDialog';

const post = api.backendApi.post;
const SCHOOL = { id: 'leaf-1', name: 'Old Name', type: 'secondary', parent_organization_id: 'root-1' };
const VERSION = { data: { id: 'v1', organization_id: 'leaf-1', version: 1, display_name: 'New Name', previous_name: 'Old Name', created_at: '' } };
const SAVED = /Saved as name version 1/;
const UNKNOWN = /We could not confirm whether this was saved/;
const NOT_SAVED = /This was not saved\. Nothing changed\./;
const answered = (status: number, data: unknown) => Object.assign(new Error('answered'), { response: { status, data } });
const keyOf = (n: number) => (post.mock.calls[n][2] as { headers: Record<string, string> }).headers['Idempotency-Key'];

function rename() {
  render(<SchoolRenameDialog open school={SCHOOL} onClose={vi.fn()} onRenamed={vi.fn()} />);
  fireEvent.change(screen.getByLabelText(/New school name/), { target: { value: 'New Name' } });
  fireEvent.click(screen.getByRole('button', { name: 'Save name' }));
}

describe('G5.2 school rename: saved only with the server receipt', () => {
  beforeEach(() => {
    post.mockReset();
    Object.defineProperty(navigator, 'onLine', { value: true, configurable: true });
  });

  it('shows no saved version while the rename awaits its 2xx, then the server receipt', async () => {
    let resolve: (value: unknown) => void = () => undefined;
    post.mockReturnValueOnce(new Promise((r) => { resolve = r; }));
    rename();
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    expect(screen.queryByText(SAVED)).not.toBeInTheDocument();
    await act(async () => { resolve(VERSION); });
    expect(await screen.findByText(SAVED)).toBeInTheDocument();
  });

  it.each([
    ['a network error (no answer)', Object.assign(new Error('Network Error'), { code: 'ERR_NETWORK' })],
    ['an aborted request', Object.assign(new Error('canceled'), { code: 'ECONNABORTED' })],
    ['a 408 request timeout', answered(408, { error: { code: 'REQUEST_TIMEOUT' } })],
    ['a coded 500', answered(500, { error: { code: 'INTERNAL_ERROR' } })],
    ['a bare 502 from the gateway', answered(502, '<html>')],
    ['a 503 with no known code', answered(503, { error: { code: 'SERVICE_UNAVAILABLE' } })],
    ['a 504 gateway timeout', answered(504, '')],
  ])('%s after a save says "not confirmed", never "not saved", and the retry reuses the intent', async (_l, failure) => {
    post.mockRejectedValueOnce(failure).mockResolvedValueOnce(VERSION);
    rename();
    expect(await screen.findByText(UNKNOWN)).toBeInTheDocument();
    expect(screen.queryByText(NOT_SAVED)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Save name' }));
    expect(await screen.findByText(SAVED)).toBeInTheDocument();
    expect(post).toHaveBeenCalledTimes(2);
    expect(post.mock.calls[1][1].intent_id).toBe(post.mock.calls[0][1].intent_id);
    expect(keyOf(1)).toBe(keyOf(0));
  });

  it('a coded 409 version conflict is a refusal, and the resubmit is a new intent', async () => {
    post.mockRejectedValueOnce(answered(409, { code: 'SCHOOL.NAME.VERSION_CONFLICT', details: { current_version: 3 } }))
      .mockResolvedValueOnce(VERSION);
    rename();
    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(screen.queryByText(UNKNOWN)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Save name' }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(2));
    expect(keyOf(1)).not.toBe(keyOf(0));
  });
});
