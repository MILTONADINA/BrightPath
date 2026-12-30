import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { CorrectGradeDialog } from '@/components/grades/lifecycle-publication/CorrectGradeDialog';
import { WithdrawGradeDialog } from '@/components/grades/lifecycle-publication/WithdrawGradeDialog';
import type { GradeVersionView } from '@/lib/api/academic-publication/grade-publication';
import { mountGuarded, reviewItem, unloadPrevented } from './guard-test-helper';

const transport = vi.hoisted(() => ({ post: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: transport }));
const published: GradeVersionView = { ...reviewItem.version, state: 'PUBLISHED', source: 'PORTAL' };
beforeEach(() => transport.post.mockReset());

for (const name of ['correction', 'withdrawal']) {
  const field = name === 'correction' ? 'Reason for correction' : 'Reason for withdrawal';
  const title = name === 'correction' ? 'Correct published grade' : 'Withdraw published grade';
  function show(close = vi.fn()) {
    return mountGuarded(name === 'correction'
      ? <CorrectGradeDialog open version={published} onClose={close} onCorrected={vi.fn()} />
      : <WithdrawGradeDialog open version={published} onClose={close} onWithdrawn={vi.fn()} />);
  }
  describe(`grade ${name} dialog`, () => {
    it('closes clean input without warning', () => {
      const close = vi.fn();
      show(close);
      expect(unloadPrevented()).toBe(false);
      fireEvent.click(screen.getByRole('button', { name: 'Close' }));
      expect(close).toHaveBeenCalledOnce();
    });

    it('guards dirty Close and Escape with the existing warning', async () => {
      const close = vi.fn();
      show(close);
      fireEvent.change(screen.getByLabelText(new RegExp(field)), { target: { value: 'Authored reason' } });
      expect(unloadPrevented()).toBe(true);
      fireEvent.click(screen.getByRole('button', { name: 'Close' }));
      expect(close).not.toHaveBeenCalled();
      fireEvent.click(await screen.findByRole('button', { name: 'Stay on this page' }));
      await waitFor(() => expect(screen.queryByText('Leave this page?')).not.toBeInTheDocument());
      expect(screen.getByLabelText(new RegExp(field))).toHaveValue('Authored reason');
      const dialog = screen.getByRole('dialog', { name: title });
      fireEvent.keyDown(within(dialog).getByRole('button', { name: 'Close' }), { key: 'Escape', keyCode: 27 });
      fireEvent.click(await screen.findByRole('button', { name: 'Leave and discard' }));
      await waitFor(() => expect(close).toHaveBeenCalledOnce());
    });

    it('keeps refused input and clears the guard only on server success', async () => {
      transport.post.mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce({ data: published });
      show();
      fireEvent.change(screen.getByLabelText(new RegExp(field)), { target: { value: 'Authored reason' } });
      fireEvent.change(screen.getByLabelText(name === 'correction' ? /Corrected value/ : /Withdrawal notice/),
        { target: { value: name === 'correction' ? '50' : 'Staff notice' } });
      const submit = screen.getByRole('button', { name: name === 'correction' ? 'Append correction' : 'Withdraw grade' });
      fireEvent.click(submit);
      const retry = await screen.findByRole('button', { name: name === 'correction' ? 'Retry correction' : 'Retry withdrawal' });
      expect(unloadPrevented()).toBe(true);
      expect(screen.getByLabelText(new RegExp(field))).toHaveValue('Authored reason');
      fireEvent.click(retry);
      await waitFor(() => expect(retry).toBeDisabled());
      await waitFor(() => expect(unloadPrevented()).toBe(false));
    });
  });
}
