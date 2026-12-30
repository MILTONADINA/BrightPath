/**
 * G5.2 / INV-VERIFY-191 (admissions): every admissions save runs through
 * `useAdmissionsIntent`. Driven here through the capacity reservation screen
 * (BP-ADMISSION-CAPACITY-RESERVE-AC-001): no saved state before the 2xx; no
 * answer, a 408 or any 5xx without a known refusal code is "Not confirmed"
 * (the place may already be held) and the retry reuses the intent id and
 * Idempotency-Key; a coded refusal (409, or a 503 release refusal) is shown as
 * a refusal and the next save is a new intent. Real page, hook and API client;
 * only the HTTP client and the session are mocked.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import CapacityAndOffers from '@/pages/admissions/CapacityAndOffers';
import { APP_ID, apiError, lostResponse, offer, postCall, readModel, renderAt } from './admissions-test-utils';

const mockGet = vi.fn();
const mockPost = vi.fn();
vi.mock('@/lib/api/backendApi', () => ({
  backendApi: { get: (...a: unknown[]) => mockGet(...a), post: (...a: unknown[]) => mockPost(...a) },
}));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    getCurrentOrganizationId: () => '11111111-1111-4111-8111-111111111111',
    user: { id: '66666666-6666-4666-8666-666666666666' },
  }),
}));

const PROGRAMME = '12121212-1212-4121-8121-121212121212';
const PERIOD = '13131313-1313-4131-8131-131313131313';
const UNKNOWN = /Not confirmed\. We did not get an answer/;
const HELD = /^Place reserved/;
const REFUSAL = "This didn't work";
const RESERVED = { data: { id: 'r1', offer_id: 'o', state: 'RESERVED', expires_at: null, released_at: null } };

const status = (code: number) =>
  Object.assign(new Error('answered'), { response: { status: code, data: { error: { code: 'INTERNAL_ERROR' } } } });
const bare = (code: number) => Object.assign(new Error('answered'), { response: { status: code, data: '<html>' } });

function show() {
  mockGet.mockResolvedValue({ data: readModel({ current_offer: offer(), offer_history: [offer()] }) });
  return renderAt(`/admissions/applications/${APP_ID}/offers`, '/admissions/applications/:id/offers', <CapacityAndOffers />);
}

async function reserve() {
  fireEvent.change(await screen.findByLabelText(/Programme ID/), { target: { value: PROGRAMME } });
  fireEvent.change(screen.getByLabelText(/Admission period ID/), { target: { value: PERIOD } });
  fireEvent.click(screen.getByRole('button', { name: 'Reserve place' }));
}

const keyOf = (n: number) => postCall(mockPost, n).headers['Idempotency-Key'];

describe('G5.2 admissions saves: held only with the server receipt', () => {
  beforeEach(() => {
    mockGet.mockReset();
    mockPost.mockReset();
  });

  it('shows no saved state while the save awaits its 2xx, then the server outcome', async () => {
    let resolve: (value: typeof RESERVED) => void = () => undefined;
    mockPost.mockReturnValueOnce(new Promise((r) => { resolve = r; }));
    show();
    await reserve();
    expect(await screen.findByRole('button', { name: 'Saving…' })).toBeDisabled();
    expect(screen.queryByText(HELD)).not.toBeInTheDocument();
    await act(async () => { resolve(RESERVED); });
    expect(await screen.findByText(HELD)).toBeInTheDocument();
  });

  it.each([
    ['a network error (no answer)', lostResponse()],
    ['an aborted request', Object.assign(new Error('canceled'), { code: 'ECONNABORTED' })],
    ['a 408 request timeout', status(408)],
    ['a coded 500', status(500)],
    ['a bare 502 from the gateway', bare(502)],
    ['a 503 with no known refusal code', status(503)],
    ['a bare 504 gateway timeout', bare(504)],
  ])('%s after a save is "not confirmed", never a refusal, and the retry reuses the intent', async (_label, failure) => {
    mockPost.mockRejectedValueOnce(failure).mockResolvedValueOnce(RESERVED);
    show();
    await reserve();
    expect(await screen.findByText(UNKNOWN)).toBeInTheDocument();
    expect(screen.queryByText(REFUSAL, { exact: false })).not.toBeInTheDocument();
    expect(screen.queryByText(HELD)).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Retry the same request' }));
    expect(await screen.findByText(HELD)).toBeInTheDocument();
    expect(mockPost).toHaveBeenCalledTimes(2);
    expect(postCall(mockPost, 1).body.intent_id).toBe(postCall(mockPost, 0).body.intent_id);
    expect(keyOf(1)).toBe(keyOf(0));
  });

  it.each([
    ['a coded 409 refusal', apiError(409, 'ADMISSIONS.CAPACITY.EXHAUSTED'), 'No place is left for this programme and period.'],
    ['a coded 503 release refusal', apiError(503, 'RELEASE.OPERATION.DISABLED'), /not enabled for your school/],
  ])('%s is shown as a refusal and the next save uses a new intent', async (_label, failure, text) => {
    mockPost.mockRejectedValueOnce(failure).mockResolvedValueOnce(RESERVED);
    show();
    await reserve();
    expect(await screen.findByText(text)).toBeInTheDocument();
    expect(screen.queryByText(UNKNOWN)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Retry the same request' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Reserve place' }));
    await waitFor(() => expect(mockPost).toHaveBeenCalledTimes(2));
    expect(keyOf(1)).not.toBe(keyOf(0));
  });
});
