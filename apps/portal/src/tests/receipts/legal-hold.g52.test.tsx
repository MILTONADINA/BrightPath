/**
 * G5.2 / INV-VERIFY-191, feature 24 (J128): the legal hold writes. No answer, a
 * 5xx or a 408 is an unknown outcome, a coded refusal is a refusal, and all of
 * them keep the intent of that exact content. A success ends that intent.
 */
import { act, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import LiftHoldForm from '@/pages/settings/legal-holds/LiftHoldForm';
import { useHoldSubmit } from '@/pages/settings/legal-holds/useHoldSubmit';

const api = vi.hoisted(() => ({ post: vi.fn() }));
vi.mock('@/lib/backend-api', () => ({ backendApi: api }));

const answered = (status: number, data: unknown = {}) =>
  Object.assign(new Error('http'), { isAxiosError: true, response: { status, data, headers: {} } });
const sent = () => api.post.mock.calls.map(([, body, config]) => [body.intent_id, config.headers['Idempotency-Key']]);

describe('legal hold receipts (G5.2)', () => {
  beforeEach(() => { api.post.mockReset(); });

  it.each([
    ['a 503', answered(503), /could not confirm/],
    ['a 408', answered(408), /could not confirm/],
    ['no answer', Object.assign(new Error('Network Error'), { isAxiosError: true, code: 'ERR_NETWORK' }), /could not confirm/],
    ['a coded 409', answered(409, { error: { code: 'LOCALE.HOLD.NOT_ACTIVE' } }), /no longer in force/],
  ])('after %s the same lift is sent with the same intent', async (_name, failure, message) => {
    api.post.mockRejectedValue(failure);
    const saved = vi.fn();
    render(<LiftHoldForm organizationId="school-a" holdId="hold-1" online saved={saved} close={vi.fn()} />);
    fireEvent.change(screen.getByLabelText(/Reason for lifting/), { target: { value: 'closed' } });
    fireEvent.change(screen.getByLabelText(/Evidence reference/), { target: { value: 'ref-1' } });
    const lift = async (count: number) => {
      fireEvent.click(screen.getByRole('button', { name: 'Lift hold' }));
      await waitFor(() => expect(api.post).toHaveBeenCalledTimes(count));
      await screen.findByText(message);
      await waitFor(() => expect(screen.getByRole('button', { name: 'Lift hold' })).toBeEnabled());
    };
    await lift(1);
    await lift(2);
    expect(sent()[1]).toEqual(sent()[0]);
    expect(sent()[0][0]).toBe(sent()[0][1]);
    expect(saved).not.toHaveBeenCalled();
  });

  it('starts a new intent for the same content after a success', async () => {
    api.post.mockResolvedValue({ data: {} });
    const content = { organization_id: 'school-a', subject_ref: 'p1', ground: 'g', authority: 'court', reason: 'r' };
    const { result } = renderHook(() => useHoldSubmit(vi.fn()));
    const place = () => act(async () => { await result.current.submit({ draft: content }, 'saved'); });
    await place();
    await place();
    expect(new Set(sent().map(([id]) => id)).size).toBe(2);
  });
});
