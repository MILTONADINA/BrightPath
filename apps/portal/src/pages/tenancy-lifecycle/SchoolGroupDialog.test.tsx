import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { registerStepUpHandler } from '@/lib/web-session/step-up-broker';
import SchoolGroupDialog from './SchoolGroupDialog';

const post = vi.hoisted(() => vi.fn());
vi.mock('@/lib/backend-api', () => ({ backendApi: { post } }));
vi.mock('@/lib/web-session/session-mode', () => ({ isBffSessionMode: () => true }));

it('double click and expired proof send one group intent and exactly one retry', async () => {
  const confirm = vi.fn().mockResolvedValue(true);
  const done = vi.fn();
  const unregister = registerStepUpHandler(confirm);
  try {
    post.mockRejectedValueOnce({ response: { data: { code: 'AUTH.ELEVATION.REQUIRED' } } })
      .mockResolvedValueOnce({ data: { id: 'group' } });
    render(<SchoolGroupDialog onCreated={done} />);
    fireEvent.click(screen.getByText('Add group'));
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'North' } });
    const save = screen.getByText('Create group');
    fireEvent.click(save);
    fireEvent.click(save);
    await waitFor(() => expect(done).toHaveBeenCalledTimes(1));
    expect(confirm).toHaveBeenCalledTimes(1);
    expect(confirm.mock.calls[0][0]).toBe('TENANT_LIFECYCLE');
    expect(post).toHaveBeenCalledTimes(2);
    expect(post.mock.calls[0]).toEqual(post.mock.calls[1]);
    const intent = post.mock.calls[0][1].intent_id;
    expect(intent).toBeTruthy();
    expect(post.mock.calls[0]).toEqual(['/organization/schools/groups', { name: 'North', intent_id: intent }, { headers: { 'Idempotency-Key': intent } }]);
  } finally {
    unregister();
  }
});
