import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { expect, it, vi } from 'vitest';
import { FieldsDialog } from '@/components/governed/FieldsDialog';
import { PlacementRecordTab } from './PlacementRecordTab';

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'author' } }) }));
const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: api }));

it('J085 explains both missing sources instead of accepting typed ids', async () => {
  api.get.mockResolvedValue({ data: { data: [], next_cursor: null } });
  render(<QueryClientProvider client={new QueryClient()}><PlacementRecordTab organizationId="school" mayDraft /></QueryClientProvider>);
  expect(await screen.findByText(/register an industry partner/i)).toBeTruthy();
  expect(screen.getByText(/create an attachment/i)).toBeTruthy();
  expect(api.get).toHaveBeenCalledWith('/tvet/attachments');
  expect(api.get).toHaveBeenCalledWith('/tvet/placement-record-requests', {
    params: { own: 'true', organization_id: 'school', limit: 100 },
  });
});

it('J085 only offers independent review, sends the selected request and binds its retry header', async () => {
  const path = '/tvet/placement-record-requests';
  api.get.mockImplementation(async (url: string) => ({ data: { next_cursor: null, data: url === path ? [
    { id: 'self', author_id: 'author', payload: {}, decision: null },
    { id: 'other', author_id: 'colleague', payload: {}, decision: null },
  ] : [] } }));
  api.post.mockResolvedValue({ data: {} });
  render(<QueryClientProvider client={new QueryClient()}><PlacementRecordTab organizationId="school" mayDraft={false} mayReview /></QueryClientProvider>);
  fireEvent.click(await screen.findByRole('button', { name: 'Publish' }));
  fireEvent.change(screen.getByRole('textbox', { name: /Reason/ }), { target: { value: ' checked ' } });
  fireEvent.change(screen.getByRole('textbox', { name: /Evidence/ }), { target: { value: 'register' } });
  const button = screen.getByRole('button', { name: 'Publish' });
  fireEvent.click(button);
  fireEvent.click(button);
  await waitFor(() => expect(api.post).toHaveBeenCalledTimes(1));
  const intent = api.post.mock.calls[0][1].intent_id;
  expect(intent).toBeTruthy();
  expect(api.post).toHaveBeenCalledWith(`${path}/other/review`, {
    decision: 'approve', reason: 'checked', evidence_ref: 'register', organization_id: 'school', intent_id: intent,
  }, { headers: { 'Idempotency-Key': intent } });
});

it('AC-D keeps the same intent after lost answers, whitespace and undo, not changes', async () => {
  const submit = vi.fn(async (_values: Record<string,string>, _id: string) => { throw new Error('lost'); });
  render(<QueryClientProvider client={new QueryClient()}><FieldsDialog title="Draft" fields={[{ name: 'reason', label: 'Reason' }]} submitLabel="Save" onClose={vi.fn()} invalidate={['school']} onSubmit={submit} /></QueryClientProvider>);
  for (const [i, value] of ['one', ' one ', 'two', 'one'].entries()) {
    fireEvent.change(screen.getByRole('textbox'), { target: { value } });
    const save = screen.getByRole('button', { name: 'Save' });
    fireEvent.click(save);
    await waitFor(() => expect(submit).toHaveBeenCalledTimes(i + 1));
    await waitFor(() => expect(save).toBeEnabled());
  }
  const [first, trimmed, different, undone] = submit.mock.calls;
  expect(first).toEqual(trimmed);
  expect(first).toEqual(undone);
  expect(first[1]).not.toEqual(different[1]);
});
