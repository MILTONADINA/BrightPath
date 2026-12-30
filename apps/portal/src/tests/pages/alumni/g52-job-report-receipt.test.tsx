/**
 * G5.2 / INV-VERIFY-191 (alumni jobs, feature 47): every jobs save classifies
 * its failure with `classifyAlumniJobsSaveError`. Driven through "Report this
 * posting" (FR-003): done only on the 2xx; no answer, an abort, a 408 or any
 * 5xx without a known code reads "We could not confirm whether this went
 * through" (never "Something went wrong") and the retry reuses the intent id
 * and Idempotency-Key; a coded 409 keeps its refusal copy. Real form and API
 * client; only the HTTP client is mocked.
 */
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { post } = vi.hoisted(() => ({ post: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { get: vi.fn(), post } }));

import { ReportJobForm } from '@/pages/alumni/jobs/ReportJobForm';

const REPORTED = { data: { id: 'r-1', state: 'OPEN' } };
const UNKNOWN = /We could not confirm whether this went through/;
const answered = (status: number, data: unknown) => Object.assign(new Error('answered'), { response: { status, data } });
const keyOf = (n: number) => (post.mock.calls[n][2] as { headers: Record<string, string> }).headers['Idempotency-Key'];

function report() {
  render(<ReportJobForm postingId="job-1" online />);
  fireEvent.click(screen.getByRole('button', { name: 'Report this posting' }));
  fireEvent.change(screen.getByLabelText(/What is wrong with this posting/), { target: { value: 'Asks for a fee' } });
  fireEvent.submit(screen.getByRole('form', { name: 'Report this posting' }));
}

describe('G5.2 alumni job report: reported only with the server receipt', () => {
  beforeEach(() => post.mockReset());

  it('shows no reported state while the report awaits its 2xx', async () => {
    let resolve: (value: unknown) => void = () => undefined;
    post.mockReturnValueOnce(new Promise((r) => { resolve = r; }));
    report();
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    await act(async () => { resolve(REPORTED); });
    expect(await screen.findByRole('status')).toBeInTheDocument();
  });

  it.each([
    ['a network error (no answer)', Object.assign(new Error('Network Error'), { code: 'ERR_NETWORK' })],
    ['an aborted request', Object.assign(new Error('canceled'), { code: 'ECONNABORTED' })],
    ['a 408 request timeout', answered(408, { error: { code: 'REQUEST_TIMEOUT' } })],
    ['a coded 500', answered(500, { error: { code: 'INTERNAL_ERROR' } })],
    ['a bare 502 from the gateway', answered(502, '<html>')],
    ['a 503 with no known code', answered(503, { error: { code: 'SERVICE_UNAVAILABLE' } })],
    ['a 504 gateway timeout', answered(504, '')],
  ])('%s after a report is "not confirmed", never a failure, and the retry reuses the intent', async (_l, failure) => {
    post.mockRejectedValueOnce(failure).mockResolvedValueOnce(REPORTED);
    report();
    expect(await screen.findByText(UNKNOWN)).toBeInTheDocument();
    expect(screen.queryByText(/Something went wrong/)).not.toBeInTheDocument();
    fireEvent.submit(screen.getByRole('form', { name: 'Report this posting' }));
    expect(await screen.findByRole('status')).toBeInTheDocument();
    expect(post).toHaveBeenCalledTimes(2);
    expect(post.mock.calls[1][1].intent_id).toBe(post.mock.calls[0][1].intent_id);
    expect(keyOf(1)).toBe(keyOf(0));
  });

  it('a coded 409 keeps its refusal copy, never "not confirmed"', async () => {
    post.mockRejectedValueOnce(answered(409, { error: { code: 'ALUMNI.JOB.VERSION_CONFLICT' } }));
    report();
    expect(await screen.findByText(/This posting changed since you opened it/)).toBeInTheDocument();
    expect(screen.queryByText(UNKNOWN)).not.toBeInTheDocument();
  });
});
