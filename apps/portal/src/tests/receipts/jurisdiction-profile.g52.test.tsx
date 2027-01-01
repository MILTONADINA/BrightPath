/**
 * G5.2 / INV-VERIFY-191, feature 24 (J127): the jurisdiction profile writes.
 * No answer, a 5xx or a 408 is an unknown outcome, a coded refusal is a
 * refusal, and all of them keep the intent of that exact content.
 */
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import ProfileForm from '@/pages/platform/jurisdiction-profiles/ProfileForm';

const api = vi.hoisted(() => ({ post: vi.fn() }));
vi.mock('@/lib/backend-api', () => ({ backendApi: api }));

const answered = (status: number, data: unknown = {}) =>
  Object.assign(new Error('http'), { isAxiosError: true, response: { status, data, headers: {} } });
const sent = () => api.post.mock.calls.map(([, body, config]) => [body.intent_id, config.headers['Idempotency-Key']]);
const draft = { id: 'draft-1', country_code: 'KE', matrix_version: '1', rights_deadline_policy_ref: 'r',
  retention_policy_ref: 't', effective_from: '2027-02-01T00:00:00.000Z', reason: 'x', supplied_by: 's', drafted_by: 'other' };

describe('jurisdiction profile receipts (G5.2)', () => {
  beforeEach(() => { api.post.mockReset(); });

  it.each([
    ['a 503', answered(503), /could not confirm/],
    ['a 408', answered(408), /could not confirm/],
    ['no answer', Object.assign(new Error('Network Error'), { isAxiosError: true, code: 'ERR_NETWORK' }), /could not confirm/],
    ['a coded 409', answered(409, { error: { code: 'LOCALE.LIFECYCLE.STALE_BASE' } }), /Start a new draft/],
  ])('after %s the same publication is sent with the same intent', async (_name, failure, message) => {
    api.post.mockRejectedValue(failure);
    const saved = vi.fn();
    render(<ProfileForm tenantId="tenant-a" editor={{ kind: 'publish', draft }} close={vi.fn()} saved={saved} />);
    fireEvent.change(screen.getByLabelText(/Decision source/), { target: { value: 'Gazette 1' } });
    const publish = async (count: number) => {
      fireEvent.click(screen.getByRole('button', { name: 'Publish' }));
      await waitFor(() => expect(api.post).toHaveBeenCalledTimes(count));
      await screen.findByText(message);
      await waitFor(() => expect(screen.getByRole('button', { name: 'Publish' })).toBeEnabled());
    };
    await publish(1);
    await publish(2);
    expect(sent()[1]).toEqual(sent()[0]);
    expect(sent()[0][0]).toBe(sent()[0][1]);
    expect(saved).not.toHaveBeenCalled();
  });
});
