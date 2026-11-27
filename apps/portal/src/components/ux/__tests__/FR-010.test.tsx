/**
 * FR-010 (BP-UX-ERROR-RECOVERY-001): an unknown provider outcome offers
 * reconciliation ("check status") by the original reference and never a
 * charge-again retry; typed error codes map to user-facing actions.
 */
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { recoveryActions } from '@/lib/ux/ux-contracts';
import { classifyCommitError, toUxErrorEnvelope, type UxReconcileResult } from '@/lib/ux/ux-effect-confirmation';
import { OutcomeUnknownStatus } from '../OutcomeUnknownStatus';
import { envelopeError, noAnswerError, renderUx } from './ux-test-utils';

const NO_RETRY = /retry|try again|pay again|charge|submit again|resend/i;

describe('BPA-UX-ACCESSIBILITY D3 FR-010', () => {
  it('a timed-out mutation is an unknown outcome bound to the original intent reference', () => {
    expect(classifyCommitError(noAnswerError(), 'intent-42')).toEqual({ kind: 'UNKNOWN_OUTCOME', reference: 'intent-42' });
    const reconcile = classifyCommitError(envelopeError(202, 'UX.OUTCOME.RECONCILE_REQUIRED', { reference: 'PAY-7' }), 'intent-42');
    expect(reconcile).toEqual({ kind: 'UNKNOWN_OUTCOME', reference: 'PAY-7' });
    expect(recoveryActions({ code: 'UX.OUTCOME.RECONCILE_REQUIRED', reference: 'PAY-7' })).toEqual(['CHECK_STATUS']);
    // A gateway page with no registered code is ambiguous too: reconcile, never claim "nothing changed".
    const gateway = Object.assign(new Error('Bad Gateway'), { response: { status: 502, data: '<html>Bad Gateway</html>' } });
    expect(classifyCommitError(gateway, 'intent-43')).toEqual({ kind: 'UNKNOWN_OUTCOME', reference: 'intent-43' });
  });

  it('reads the canonical typed envelope without echoing submitted values', () => {
    const env = toUxErrorEnvelope(envelopeError(400, 'VALIDATION.FIELD_INVALID', { fields: [{ path: 'amount', code: 'VALIDATION.FIELD_INVALID' }, { path: 3 }] }));
    expect(env).toEqual(expect.objectContaining({ code: 'VALIDATION.FIELD_INVALID', fields: [{ path: 'amount', code: 'VALIDATION.FIELD_INVALID' }] }));
    expect(toUxErrorEnvelope(new Error('plain'))).toBeNull();
  });

  it('shows the original reference and offers only check status, whatever the answer', async () => {
    const user = userEvent.setup();
    const answers: UxReconcileResult[] = ['STILL_UNKNOWN', 'NOT_APPLIED', 'CONFIRMED'];
    const check = vi.fn(async () => answers.shift() ?? 'STILL_UNKNOWN');
    const onConfirmed = vi.fn();
    renderUx(<OutcomeUnknownStatus reference="PAY-2026-000123" onCheckStatus={check} onConfirmed={onConfirmed} />);

    expect(screen.getByRole('heading', { name: 'We could not confirm this yet' })).toBeInTheDocument();
    expect(document.querySelector('[data-ux-reference]')).toHaveTextContent('PAY-2026-000123');
    expect(document.querySelector('[data-ux-reference]')).toHaveAttribute('dir', 'ltr');

    for (const expected of ['Still not confirmed', 'not applied', 'Confirmed. This was recorded.']) {
      await user.click(screen.getByRole('button', { name: 'Check status' }));
      await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent(expected));
      expect(screen.getAllByRole('button').map((b) => b.textContent ?? '')).toEqual(['Check status']);
      expect(screen.queryByRole('button', { name: NO_RETRY })).toBeNull();
    }
    expect(check).toHaveBeenCalledWith('PAY-2026-000123');
    expect(onConfirmed).toHaveBeenCalledTimes(1);
  });

  it('a failed status check keeps the reference and still offers no retry of the effect', async () => {
    const user = userEvent.setup();
    renderUx(<OutcomeUnknownStatus reference="PAY-9" onCheckStatus={() => Promise.reject(new Error('offline'))} />);
    await user.click(screen.getByRole('button', { name: 'Check status' }));
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Your reference is still valid'));
    expect(screen.queryByRole('button', { name: NO_RETRY })).toBeNull();
  });
});
