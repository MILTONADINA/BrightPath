/**
 * US-41.4: committed records are corrected, not undone. After commit there is
 * no undo of any kind; "Correct with reason" stays available beyond any timer
 * and a further correction is a new reasoned version with a new intent. An
 * indeterminate outcome offers no repeat and keeps the same intent.
 */
import { beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { CorrectWithReason, COMMITTED_TITLE } from './CorrectWithReason';
import type { CorrectionHttp } from './correctionClient';

type PostMock = Mock<CorrectionHttp['post']>;
type PostCall = [string, { intent_id: string }, { headers: Record<string, string> }];

vi.mock('@/components/navigation/capability-projection/useCapabilityProjection', () => ({
  useIsOperationAdmitted: (id: string | null | undefined) => id === 'grade.correct',
}));
vi.mock('@/lib/backend-api', () => ({ backendApi: { get: vi.fn(), post: vi.fn() } }));

const prior = { versionId: 'g-1', version: 1, fields: [{ label: 'Mark', value: '62' }] };

function renderPattern(post: PostMock, onCheckOutcome = vi.fn()) {
  render(
    <CorrectWithReason
      aggregatePath="grades"
      recordId="grade-9"
      correctionOperationId="grade.correct"
      recordLabel="Mathematics mark"
      priorVersion={prior}
      buildPayload={() => ({ mark: 64 })}
      onCheckOutcome={onCheckOutcome}
      http={{ post }}
    />,
  );
  return { onCheckOutcome };
}

const open = async () =>
  fireEvent.click(await screen.findByRole('button', { name: 'Correct with reason' }));
/** MUI keeps siblings aria-hidden until the dialog's exit transition ends. */
const dialogGone = () => waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
const reason = (v: string) =>
  fireEvent.change(screen.getByRole('textbox', { name: /Reason for correction/ }), { target: { value: v } });
const save = () => fireEvent.click(screen.getByRole('button', { name: 'Save correction' }));

describe('US-41.4 no undo after commit', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('offers no undo after commit and keeps correction available after the timer', async () => {
    const post = vi.fn<CorrectionHttp['post']>().mockResolvedValue({ data: { version: 2 } });
    renderPattern(post);
    await open();
    reason('Marking error on question 4');
    save();
    await waitFor(() => expect(screen.getByTestId('correction-committed')).toHaveTextContent(COMMITTED_TITLE));
    expect(screen.queryByRole('button', { name: /undo/i })).toBeNull();
    expect(screen.queryByText(/undo/i)).toBeNull();
    expect(screen.queryByRole('button', { name: 'Save correction' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    await dialogGone();

    // The pattern owns no undo timer at all: there is nothing that expires,
    // so the correction stays available for as long as the record is shown.
    expect(screen.getByRole('button', { name: 'Correct with reason' })).toBeInTheDocument();
    await open();
    expect(screen.getByRole('textbox', { name: /Reason for correction/ })).toHaveValue('');
    reason('Second marking review');
    save();
    await waitFor(() => expect(post).toHaveBeenCalledTimes(2));
    const [first, second] = post.mock.calls as PostCall[];
    expect(second[2].headers['Idempotency-Key']).not.toBe(first[2].headers['Idempotency-Key']);
    expect(second[1].intent_id).not.toBe(first[1].intent_id);
  });

  it('an indeterminate outcome offers no repeat and survives closing the dialog with the same intent', async () => {
    const post = vi.fn<CorrectionHttp['post']>().mockRejectedValue(new Error('Network Error')); // no response: may have reached the server
    const { onCheckOutcome } = renderPattern(post);
    await open();
    reason('Transcription error');
    save();
    await waitFor(() => expect(screen.getByTestId('view-state-panel')).toHaveAttribute('data-state', 'indeterminate'));
    expect(screen.queryByRole('button', { name: 'Save correction' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Try again' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Check outcome' }));
    expect(onCheckOutcome).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    await dialogGone();
    await open();
    expect(screen.getByTestId('view-state-panel')).toHaveAttribute('data-state', 'indeterminate');
    expect(screen.queryByRole('button', { name: 'Save correction' })).toBeNull();
    expect(post).toHaveBeenCalledTimes(1);
  });

  it('a 2xx carrying OUTCOME.STATE.INDETERMINATE is never shown as saved', async () => {
    const post = vi.fn<CorrectionHttp['post']>().mockResolvedValue({ data: { code: 'OUTCOME.STATE.INDETERMINATE' } });
    renderPattern(post);
    await open();
    reason('Late moderation');
    save();
    await waitFor(() => expect(screen.getByTestId('view-state-panel')).toHaveAttribute('data-state', 'indeterminate'));
    expect(screen.queryByTestId('correction-committed')).toBeNull();
  });
});
