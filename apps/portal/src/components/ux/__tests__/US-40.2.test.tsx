/**
 * US-40.2: forms, errors and confirmations preserve work and intent. Entries
 * survive a rejection, an unknown provider outcome offers check status and no
 * charge-again, a stale confirmation never commits, and the destructive
 * literal is never autofilled. Uploads stay disabled in the first profile.
 */
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { applyFieldErrors, autoCompleteFor, UX_UPLOADS_ENABLED_IN_FIRST_PROFILE } from '@/lib/ux/ux-contracts';
import { EffectConfirmationDialog } from '../EffectConfirmationDialog';
import type { UxEffectCommitter } from '../useEffectConfirmation';
import { envelopeError, noAnswerError, previewFixture, renderUx } from './ux-test-utils';

describe('BPA-UX-ACCESSIBILITY D3 US-40.2', () => {
  it('a field rejection keeps every entry and names the field', () => {
    const values = { payer_name: 'Amina', amount: '1500' };
    const out = applyFieldErrors(values, { code: 'VALIDATION.FIELD_INVALID', fields: [{ path: 'amount', code: 'VALIDATION.FIELD_INVALID' }] });
    expect(out.values).toBe(values);
    expect(out.errors).toEqual({ amount: 'VALIDATION.FIELD_INVALID' });
  });

  it('protected confirmation inputs are never autofilled; uploads stay off', () => {
    expect(autoCompleteFor('destructive_confirmation')).toBe('off');
    expect(UX_UPLOADS_ENABLED_IN_FIRST_PROFILE).toBe(false);
  });

  it('an unknown outcome withdraws confirm and offers check status by the original reference', async () => {
    const user = userEvent.setup();
    const onCommit = vi.fn<UxEffectCommitter>().mockRejectedValue(noAnswerError());
    const check = vi.fn(async () => 'STILL_UNKNOWN' as const);
    renderUx(
      <EffectConfirmationDialog
        open
        preview={previewFixture({ destructive_literal: null })}
        onClose={() => undefined}
        onCommit={onCommit}
        onReviewAgain={() => undefined}
        onCheckStatus={check}
        mintIntentId={() => 'intent-unknown-1'}
      />,
    );
    await user.click(screen.getByRole('button', { name: /^Confirm:/ }));
    await waitFor(() => expect(document.querySelector('[data-ux-outcome="unknown"]')).not.toBeNull());
    expect(document.querySelector('[data-ux-reference]')).toHaveTextContent('intent-unknown-1');
    expect(screen.queryByRole('button', { name: /^Confirm:/ })).toBeNull();
    expect(screen.queryByRole('button', { name: /retry|again|charge|pay/i })).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Check status' }));
    expect(check).toHaveBeenCalledWith('intent-unknown-1');
    expect(onCommit).toHaveBeenCalledTimes(1);
  });

  it('a field rejection inside the dialog keeps the typed literal and allows a corrected resubmit', async () => {
    const user = userEvent.setup();
    const onCommit = vi
      .fn<UxEffectCommitter>()
      .mockRejectedValueOnce(envelopeError(400, 'VALIDATION.FIELD_INVALID', { fields: [{ path: 'reason', code: 'VALIDATION.FIELD_REQUIRED' }] }))
      .mockResolvedValueOnce({});
    renderUx(
      <EffectConfirmationDialog open preview={previewFixture()} onClose={() => undefined} onCommit={onCommit} onReviewAgain={() => undefined} mintIntentId={() => 'intent-x'} />,
    );
    const literal = screen.getByLabelText(/Type REVERSE to confirm/);
    await user.type(literal, 'REVERSE{Enter}');
    expect(await screen.findByText(/Some details need attention/)).toBeInTheDocument();
    expect(literal).toHaveValue('REVERSE');
    await user.click(screen.getByRole('button', { name: /^Confirm:/ }));
    await waitFor(() => expect(onCommit).toHaveBeenCalledTimes(2));
    // Same digest, same intent: a retry of one confirmation is idempotent.
    expect(onCommit.mock.calls[1][1]).toBe(onCommit.mock.calls[0][1]);
  });
});
