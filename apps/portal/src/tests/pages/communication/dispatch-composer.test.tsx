/**
 * features/feature-09 FR-023 (BP-COMMS-PROVIDER-CHANNEL-001). The dispatch composer shows
 * a message as accepted only after the server answers, and a retry of one message reuses
 * its intent id.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

vi.mock('@/lib/api/comm-dispatch-accept', () => ({
  acceptCommDispatch: vi.fn(),
  COMM_DISPATCH_BODY_LIMIT: 1600,
}));

import { acceptCommDispatch, type CommDispatchAccepted } from '@/lib/api/comm-dispatch-accept';
import DispatchComposer from '@/pages/communication/dispatch/DispatchComposer';

const MESSAGE = '22222222-2222-4222-8222-222222222222';
const AUDIENCE = '44444444-4444-4444-8444-444444444444';

const SCHOOL = '11111111-1111-4111-8111-111111111111';
const DIGEST = 'a'.repeat(64);

const ACCEPTED: CommDispatchAccepted = {
  message_id: '99999999-9999-4999-8999-999999999999',
  intent_id: 'ignored-in-test',
  replayed: false,
  audience: { estimated: 1, committed: 1, excluded: 0, status: 'COMPLETE' },
  operation_refs: ['aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'],
};

function composer() {
  return render(
    <DispatchComposer
      schoolId={SCHOOL}
      reviewedDigest={DIGEST}
      messageRef={MESSAGE}
      audienceRef={AUDIENCE}
      messagePreview="Parents evening is on Friday."
    />
  );
}

describe('FR-023 dispatch composer', () => {
  beforeEach(() => {
    vi.mocked(acceptCommDispatch).mockReset();
  });

  it('shows nothing as accepted while the request is pending, and only after the server answers', async () => {
    let answer: (value: CommDispatchAccepted) => void = () => undefined;
    vi.mocked(acceptCommDispatch).mockReturnValue(
      new Promise<CommDispatchAccepted>((resolve) => {
        answer = resolve;
      })
    );
    composer();
    await userEvent.type(screen.getByLabelText('Message'), 'Parents evening is on Friday.');
    await userEvent.click(screen.getByRole('button', { name: 'Send' }));
    expect(screen.queryByText(/Accepted for/)).toBeNull();
    answer(ACCEPTED);
    expect(await screen.findByText(/Accepted for 1 recipient/)).toBeTruthy();
  });

  it('never shows an accepted state when the request fails, and says the message was not confirmed', async () => {
    vi.mocked(acceptCommDispatch).mockRejectedValue(new Error('network'));
    composer();
    await userEvent.type(screen.getByLabelText('Message'), 'Parents evening is on Friday.');
    await userEvent.click(screen.getByRole('button', { name: 'Send' }));
    expect(
      await screen.findByText('Not confirmed. Retry sends the same message once.')
    ).toBeTruthy();
    expect(screen.queryByText(/Accepted for/)).toBeNull();
  });

  it('reuses the same intent id when the same message is retried', async () => {
    vi.mocked(acceptCommDispatch)
      .mockRejectedValueOnce(new Error('network'))
      .mockResolvedValueOnce(ACCEPTED)
      .mockResolvedValueOnce(ACCEPTED);
    composer();
    const field = screen.getByLabelText('Message');
    await userEvent.type(field, 'Parents evening is on Friday.');
    await userEvent.click(screen.getByRole('button', { name: 'Send' }));
    await screen.findByText('Not confirmed. Retry sends the same message once.');
    await userEvent.click(screen.getByRole('button', { name: 'Retry' }));
    await waitFor(() => expect(acceptCommDispatch).toHaveBeenCalledTimes(2));
    const first = vi.mocked(acceptCommDispatch).mock.calls[0]?.[0];
    const retry = vi.mocked(acceptCommDispatch).mock.calls[1]?.[0];
    expect(retry?.intent_id).toBe(first?.intent_id);
    expect(retry?.channels).toEqual(['sms']);
    expect(retry?.audience_ref).toBe(AUDIENCE);
    expect(retry).not.toHaveProperty('learner_refs');
  });

  it('uses a new intent when the message changes after an uncertain result', async () => {
    vi.mocked(acceptCommDispatch).mockRejectedValue(new Error('network'));
    const view = composer();
    const field = screen.getByLabelText('Message');
    await userEvent.type(field, 'Meeting Friday.');
    await userEvent.click(screen.getByRole('button', { name: 'Send' }));
    await screen.findByRole('button', { name: 'Retry' });
    view.rerender(
      <DispatchComposer
        schoolId={SCHOOL}
        reviewedDigest={DIGEST}
        messageRef={AUDIENCE}
        audienceRef={AUDIENCE}
        messagePreview="Meeting at noon."
      />
    );
    await userEvent.click(screen.getByRole('button', { name: 'Retry' }));
    await waitFor(() => expect(acceptCommDispatch).toHaveBeenCalledTimes(2));
    const [first, second] = vi.mocked(acceptCommDispatch).mock.calls;
    expect(second[0].intent_id).not.toBe(first[0].intent_id);
  });

  it('uses a new intent when the audience changes after an uncertain result', async () => {
    vi.mocked(acceptCommDispatch).mockRejectedValue(new Error('network'));
    const view = composer();
    await userEvent.type(screen.getByLabelText('Message'), 'Meeting Friday.');
    await userEvent.click(screen.getByRole('button', { name: 'Send' }));
    await screen.findByRole('button', { name: 'Retry' });
    view.rerender(
      <DispatchComposer
        schoolId={SCHOOL}
        reviewedDigest={DIGEST}
        messageRef={MESSAGE}
        audienceRef={MESSAGE}
        messagePreview="Meeting Friday."
      />
    );
    await userEvent.click(screen.getByRole('button', { name: 'Retry' }));
    await waitFor(() => expect(acceptCommDispatch).toHaveBeenCalledTimes(2));
    const [first, second] = vi.mocked(acceptCommDispatch).mock.calls;
    expect(second[0].intent_id).not.toBe(first[0].intent_id);
    expect(second[0].audience_ref).toBe(MESSAGE);
    expect(second[0]).not.toHaveProperty('organization_id');
  });
});
