/**
 * G5.2 / INV-VERIFY-191 for the governed dialog (research policy draft, publish
 * and withdraw): every retry of one open dialog repeats its intent id. The real
 * dialog and query client; only the transport is stubbed.
 */
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const post = vi.hoisted(() => vi.fn());
vi.mock('@/lib/api/backendApi', () => ({ backendApi: { post } }));

import { FieldsDialog } from '@/components/governed/FieldsDialog';

const answer = (status: number, code?: string) =>
  Object.assign(new Error(`HTTP ${status}`), {
    response: { status, data: code ? { code } : {} },
  });

function open() {
  const onClose = vi.fn();
  const view = render(
    <QueryClientProvider client={new QueryClient()}>
      <FieldsDialog
        title="Withdraw"
        submitLabel="Withdraw"
        fields={[{ name: 'reason', label: 'Reason' }]}
        invalidate={['research-policy']}
        onClose={onClose}
        request={(values) => ({ url: '/governed', body: { reason: values.reason } })}
      />
    </QueryClientProvider>
  );
  fireEvent.change(screen.getByRole('textbox', { name: /reason/i }), {
    target: { value: 'institution review' },
  });
  return { onClose, view };
}

const submit = async (calls: number) => {
  const button = screen.getByRole('button', { name: 'Withdraw' });
  await waitFor(() => expect(button).toBeEnabled());
  fireEvent.click(button);
  await waitFor(() => expect(post).toHaveBeenCalledTimes(calls));
};

const intents = () => post.mock.calls.map(([, body]) => (body as { intent_id: string }).intent_id);

beforeEach(() => post.mockReset());

describe('G5.2 governed dialog keeps one intent per open act', () => {
  it.each([
    ['a 503 answer', answer(503)],
    ['a 408 answer', answer(408)],
    ['no answer', new Error('Network Error')],
    ['a coded 409 refusal', answer(409, 'RESEARCH.POLICY.VERSION_CONFLICT')],
  ])('repeats the intent after %s', async (_name, failure) => {
    post.mockRejectedValueOnce(failure).mockResolvedValue({ data: {} });
    const { onClose } = open();

    await submit(1);
    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
    await submit(2);

    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(intents()[0]).toEqual(expect.any(String));
    expect(intents()[1]).toBe(intents()[0]);
    expect(post).toHaveBeenLastCalledWith('/governed', {
      reason: 'institution review',
      intent_id: intents()[0],
    });
  });

  it('mints a new intent for a newly opened dialog', async () => {
    post.mockResolvedValue({ data: {} });
    const first = open();
    await submit(1);
    first.view.unmount();
    open();
    await submit(2);

    expect(intents()[1]).not.toBe(intents()[0]);
  });
});
