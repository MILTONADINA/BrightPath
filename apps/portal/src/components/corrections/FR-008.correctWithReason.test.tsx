/**
 * FR-008 (BP-UX-STATUS-CORRECTION-001): a committed high-integrity record
 * offers an authorized, reasoned, append-only versioned correction. The
 * control exists only when the projection admits the aggregate's correction
 * operation; the reason is mandatory; the prior version is visible; the
 * request carries Idempotency-Key + intent_id; a version conflict is shown by
 * code and keeps the typed reason.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { CorrectWithReason, type CorrectWithReasonProps } from './CorrectWithReason';
import { correctionBody, correctionPath } from './correctionClient';
import { REASON_REQUIRED_MESSAGE } from './useCorrectionSubmission';

const admitted = new Set<string>();
vi.mock('@/components/navigation/capability-projection/useCapabilityProjection', () => ({
  useIsOperationAdmitted: (id: string | null | undefined) => (id ? admitted.has(id) : false),
}));
vi.mock('@/lib/backend-api', () => ({ backendApi: { get: vi.fn(), post: vi.fn() } }));

const OP = 'attendance.session.correct';
const prior = { versionId: 'v-1', version: 1, committedAt: '12 November, 08:10', fields: [{ label: 'Present', value: '28 of 30' }] };

function setup(overrides: Partial<CorrectWithReasonProps> = {}) {
  const post = vi.fn();
  const props: CorrectWithReasonProps = {
    aggregatePath: 'attendance/sessions',
    recordId: 'rec-1',
    correctionOperationId: OP,
    recordLabel: 'attendance, Grade 3B',
    priorVersion: prior,
    buildPayload: () => ({ present_count: 29, intent_id: 'payload-must-not-win' }),
    http: { post },
    ...overrides,
  };
  const view = render(<CorrectWithReason {...props} />);
  return { post, props, ...view };
}

const openDialog = () => fireEvent.click(screen.getByRole('button', { name: 'Correct with reason' }));
const typeReason = (text: string) =>
  fireEvent.change(screen.getByRole('textbox', { name: /Reason for correction/ }), { target: { value: text } });

describe('FR-008 Correct with reason', () => {
  beforeEach(() => {
    admitted.clear();
  });

  it('is absent when the correction operation is not admitted (role labels do not matter)', () => {
    setup();
    expect(screen.queryByRole('button', { name: 'Correct with reason' })).toBeNull();
  });

  it('shows the prior version, a programmatically labelled dialog and 48 px targets', () => {
    admitted.add(OP);
    setup();
    const trigger = screen.getByRole('button', { name: 'Correct with reason' });
    expect(trigger).toHaveStyle({ minWidth: '48px', minHeight: '48px' });
    openDialog();
    const dialog = screen.getByRole('dialog', { name: 'Correct attendance, Grade 3B' });
    expect(within(dialog).getByTestId('correction-prior-version')).toHaveTextContent('Saved version 1');
    expect(within(dialog).getByText('28 of 30')).toBeInTheDocument();
    expect(within(dialog).getByRole('textbox', { name: /Reason for correction/ })).toBeRequired();
  });

  it('requires a reason before anything is sent', () => {
    admitted.add(OP);
    const { post } = setup();
    openDialog();
    fireEvent.click(screen.getByRole('button', { name: 'Save correction' }));
    expect(screen.getByText(REASON_REQUIRED_MESSAGE)).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: /Reason for correction/ })).toHaveAttribute('aria-invalid', 'true');
    expect(post).not.toHaveBeenCalled();
  });

  it('posts to the aggregate correction route with Idempotency-Key and intent_id', async () => {
    admitted.add(OP);
    const { post } = setup();
    post.mockResolvedValue({ data: { version: 2 } });
    openDialog();
    typeReason('  Two learners arrived late and were marked absent  ');
    fireEvent.click(screen.getByRole('button', { name: 'Save correction' }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(1));
    const [url, body, config] = post.mock.calls[0];
    expect(url).toBe('/attendance/sessions/rec-1/corrections');
    expect(body.reason).toBe('Two learners arrived late and were marked absent');
    expect(body.present_count).toBe(29);
    expect(body.intent_id).not.toBe('payload-must-not-win');
    expect(body.intent_id).toMatch(/^[0-9a-f-]{36}$/);
    expect(config.headers['Idempotency-Key']).toMatch(/^[0-9a-f-]{36}$/);
    expect(config.headers['Idempotency-Key']).not.toBe(body.intent_id);
  });

  it('maps 409 RECORD.VERSION.CONFLICT by code, keeps the reason and starts a new intent only against a newer version', async () => {
    admitted.add(OP);
    const { post, props, rerender } = setup();
    post.mockRejectedValueOnce(
      Object.assign(new Error('conflict'), {
        response: { status: 409, data: { success: false, data: null, error: { code: 'RECORD.VERSION.CONFLICT' } } },
      }),
    );
    openDialog();
    typeReason('Wrong class selected');
    fireEvent.click(screen.getByRole('button', { name: 'Save correction' }));
    await waitFor(() => expect(screen.getByTestId('view-state-panel')).toHaveAttribute('data-state', 'conflict'));
    expect(screen.getByRole('textbox', { name: /Reason for correction/ })).toHaveValue('Wrong class selected');
    expect(screen.queryByRole('button', { name: 'Save correction' })).toBeNull();
    const firstKey = post.mock.calls[0][2].headers['Idempotency-Key'];

    post.mockResolvedValueOnce({ data: { version: 3 } });
    rerender(<CorrectWithReason {...props} priorVersion={{ ...prior, versionId: 'v-2', version: 2 }} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Save correction' }));
    await waitFor(() => expect(post).toHaveBeenCalledTimes(2));
    expect(post.mock.calls[1][2].headers['Idempotency-Key']).not.toBe(firstKey);
    expect(post.mock.calls[1][1].reason).toBe('Wrong class selected');
  });

  it('refuses unsafe aggregate paths without sending', () => {
    expect(correctionPath('../admin', 'x')).toBeNull();
    expect(correctionPath('Attendance', 'x')).toBeNull();
    expect(correctionPath('grades', 'a/b')).toBe('/grades/a%2Fb/corrections');
    expect(
      correctionBody({ aggregatePath: 'grades', recordId: '1', intentId: 'i', idempotencyKey: 'k', reason: ' r ', payload: { reason: 'x' } }),
    ).toEqual({ intent_id: 'i', reason: 'r' });
  });
});
