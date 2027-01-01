import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { ApprovalDecisionForm } from '@/components/grades/lifecycle-review/ApprovalDecisionForm';
import { ModerationForm } from '@/components/grades/lifecycle-review/ModerationForm';
import { leaveEditor, mountGuarded, reviewItem, unloadPrevented } from './guard-test-helper';

const transport = vi.hoisted(() => ({ post: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: transport }));
beforeEach(() => transport.post.mockReset());

it('AC2 caps and counts approval reasons at 500 characters', () => {
  mountGuarded(<ApprovalDecisionForm item={reviewItem} onRecorded={vi.fn()} />);
  const input = screen.getByLabelText(/Reason \(required/);
  fireEvent.change(input, { target: { value: 'x'.repeat(501) } });
  expect(input).toHaveValue('x'.repeat(500));
  expect(input).toHaveAttribute('maxlength', '500');
  expect(screen.getByText(/500\/500/)).toBeInTheDocument();
});

const families = [
  { name: 'moderation', Form: ModerationForm, field: /Reviewer note/, submit: 'Record moderation outcome' },
  { name: 'approval', Form: ApprovalDecisionForm, field: /Reason \(required/, submit: 'Approve (does not publish)' },
];

for (const { name, Form, field, submit } of families) {
  describe(`${name} unsaved input`, () => {
    it('leaves clean input without a warning or unload prompt', () => {
      mountGuarded(<Form item={reviewItem} onRecorded={vi.fn()} />);
      expect(unloadPrevented()).toBe(false);
      leaveEditor();
      expect(screen.getByText('Destination')).toBeInTheDocument();
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

    it('warns on navigation and reload/close with dirty input; Stay preserves it', async () => {
      mountGuarded(<Form item={reviewItem} onRecorded={vi.fn()} />);
      fireEvent.change(screen.getByLabelText(field), { target: { value: 'Review draft' } });
      expect(unloadPrevented()).toBe(true);
      leaveEditor();
      const stay = await screen.findByRole('button', { name: 'Stay on this page' });
      await waitFor(() => expect(stay).toHaveFocus());
      fireEvent.click(stay);
      await waitFor(() => expect(screen.queryByText('Leave this page?')).not.toBeInTheDocument());
      expect(screen.getByLabelText(field)).toHaveValue('Review draft');
      expect(screen.queryByText('Destination')).not.toBeInTheDocument();
      leaveEditor();
      fireEvent.click(await screen.findByRole('button', { name: 'Leave and discard' }));
      expect(screen.getByText('Destination')).toBeInTheDocument();
      expect(unloadPrevented()).toBe(false);
    });

    it('becomes clean when all authored values are undone', () => {
      mountGuarded(<Form item={reviewItem} onRecorded={vi.fn()} />);
      fireEvent.change(screen.getByLabelText(field), { target: { value: 'draft' } });
      expect(unloadPrevented()).toBe(true);
      fireEvent.change(screen.getByLabelText(field), { target: { value: '' } });
      expect(unloadPrevented()).toBe(false);
    });

    it('keeps a refused save dirty and clears only after an acknowledged retry', async () => {
      transport.post.mockRejectedValueOnce(new Error('offline'))
        .mockResolvedValueOnce({ data: reviewItem.version });
      const recorded = vi.fn();
      mountGuarded(<Form item={reviewItem} onRecorded={recorded} />);
      fireEvent.change(screen.getByLabelText(field), { target: { value: 'Decision reason' } });
      fireEvent.click(screen.getByRole('radio', { name: 'I have no conflict of interest with this grade' }));
      if (name === 'moderation') {
        fireEvent.click(screen.getByRole('radio', { name: /Confirm \(moves/ }));
      }
      fireEvent.click(screen.getByRole('button', { name: submit }));
      await waitFor(() => expect(screen.getByRole('button', { name: submit })).toBeEnabled());
      expect(recorded).not.toHaveBeenCalled();
      expect(screen.getByLabelText(field)).toHaveValue('Decision reason');
      expect(unloadPrevented()).toBe(true);
      fireEvent.click(screen.getByRole('button', { name: submit }));
      await waitFor(() => expect(recorded).toHaveBeenCalledOnce());
      expect(unloadPrevented()).toBe(false);
    });
  });
}
