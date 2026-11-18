/**
 * FR-008 (BP-UX-EFFECT-CONFIRMATION-001): a high-impact confirmation binds the
 * exact subject and consequence; a stale confirmation for another amount does
 * not commit; no biometric or generic modal label grants authority; the
 * exact-literal destructive check stays keyboard-accessible.
 */
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { classifyCommitError, exactLiteralMatches, formatMinorAmount, type UxEffectPreview } from '@/lib/ux/ux-effect-confirmation';
import { EffectConfirmationDialog } from '../EffectConfirmationDialog';
import type { UxEffectCommitter } from '../useEffectConfirmation';
import { DIGEST_1, DIGEST_2, envelopeError, previewFixture, renderUx } from './ux-test-utils';

let seq = 0;

function Host({ onCommit }: { onCommit: UxEffectCommitter }) {
  const [preview, setPreview] = useState<UxEffectPreview>(previewFixture());
  const [open, setOpen] = useState(true);
  return (
    <EffectConfirmationDialog
      open={open}
      preview={preview}
      onClose={() => setOpen(false)}
      onCommit={onCommit}
      onReviewAgain={() => setPreview(previewFixture({ amount_minor: '175000', resource_version: 'v2', effect_digest: DIGEST_2 }))}
      mintIntentId={() => `intent-${(seq += 1)}`}
    />
  );
}

describe('BPA-UX-ACCESSIBILITY D3 FR-008', () => {
  it('formats minor units exactly and matches the literal case-sensitively', () => {
    expect(formatMinorAmount('150000', 'KES')).toContain('1,500.00');
    expect(formatMinorAmount('5', 'KES')).toContain('0.05');
    expect(exactLiteralMatches('reverse', 'REVERSE')).toBe(false);
    expect(exactLiteralMatches(' REVERSE', 'REVERSE')).toBe(false);
    expect(exactLiteralMatches('REVERSE', 'REVERSE')).toBe(true);
  });

  it('classifies stale by registered code, never by HTTP status', () => {
    expect(classifyCommitError(envelopeError(409, 'UX.CONFIRMATION.STALE'), 'i').kind).toBe('STALE');
    expect(classifyCommitError(envelopeError(409, 'RESOURCE.CONFLICT'), 'i').kind).toBe('FAILED');
  });

  it('a stale confirmation does not commit; review again binds a new digest under a new intent', async () => {
    const user = userEvent.setup();
    const onCommit = vi
      .fn<UxEffectCommitter>()
      .mockRejectedValueOnce(envelopeError(409, 'UX.CONFIRMATION.STALE'))
      .mockResolvedValueOnce({ status: 'COMMITTED' });
    renderUx(<Host onCommit={onCommit} />);

    const dialog = await screen.findByRole('dialog');
    expect(dialog).toHaveTextContent('Amina');
    expect(dialog).toHaveTextContent('1,500.00');
    expect(screen.queryByRole('button', { name: /^(ok|yes)$|biometric|fingerprint/i })).toBeNull();
    const confirm = screen.getByRole('button', { name: /Confirm: Reverse payment of .*1,500\.00 for Amina/ });
    expect(confirm).toBeDisabled();

    const literal = screen.getByLabelText(/Type REVERSE to confirm/);
    expect(literal).toHaveAttribute('autocomplete', 'off');
    await user.click(literal);
    await user.keyboard('reverse');
    expect(confirm).toBeDisabled();
    await user.clear(literal);
    await user.keyboard('REVERSE{Enter}');

    await waitFor(() => expect(onCommit).toHaveBeenCalledTimes(1));
    const [firstBody, firstKey] = onCommit.mock.calls[0];
    expect(firstBody).toEqual({ intent_id: firstKey, confirmed_effect_digest: DIGEST_1 });
    expect(await screen.findByText(/This changed after you reviewed it/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Confirm:/ })).toBeNull();

    await user.click(screen.getByRole('button', { name: 'Review again' }));
    expect(await screen.findByText(/1,750\.00/, { selector: '[data-ux-effect-amount]' })).toBeInTheDocument();
    const literalAgain = screen.getByLabelText(/Type REVERSE to confirm/);
    expect(literalAgain).toHaveValue('');
    await user.click(literalAgain);
    await user.keyboard('REVERSE{Enter}');

    await waitFor(() => expect(onCommit).toHaveBeenCalledTimes(2));
    const [secondBody, secondKey] = onCommit.mock.calls[1];
    expect(secondBody.confirmed_effect_digest).toBe(DIGEST_2);
    expect(secondKey).not.toBe(firstKey);
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('nothing can be confirmed without a complete server preview', () => {
    renderUx(
      <EffectConfirmationDialog
        open
        preview={previewFixture({ effect_digest: '' })}
        onClose={() => undefined}
        onCommit={vi.fn()}
        onReviewAgain={() => undefined}
      />,
    );
    expect(screen.getByText(/could not be loaded/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Confirm:/ })).toBeNull();
  });
});
