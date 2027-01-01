import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { beforeEach, expect, it, vi } from 'vitest';
import { FieldsDialog } from '@/components/governed/FieldsDialog';
import { PlacementRecordTab } from './PlacementRecordTab';
import { PATH, draft, server } from './test-server';

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'author' } }) }));
const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: api }));
beforeEach(() => {
  api.get.mockReset();
  api.post.mockReset();
});

const view = (mayDraft = false) => render(
  <QueryClientProvider client={new QueryClient()}><PlacementRecordTab organizationId="school" mayDraft={mayDraft} /></QueryClientProvider>,
);
const pick = async (name: RegExp, option: string) => {
  fireEvent.mouseDown(await screen.findByRole('combobox', { name }));
  fireEvent.click(await within(await screen.findByRole('listbox')).findByText(option));
};
const fill = (name: RegExp, value: string) =>
  fireEvent.change(screen.getByRole('textbox', { name }), { target: { value } });

it('J085 explains both missing sources instead of accepting typed ids', async () => {
  api.get.mockImplementation(server({ attachments: [], partners: [] }));
  view(true);
  expect(await screen.findByText(/register an industry partner/i)).toBeTruthy();
  expect(await screen.findByText(/create an attachment/i)).toBeTruthy();
});

it('J085 publishes the newest draft with its reviewed version and picked evidence', async () => {
  api.get.mockImplementation(server({
    mayReview: true,
    rows: [draft('self', { author_id: 'author' }), draft('other', { version: 2 })],
  }));
  api.post.mockResolvedValue({ data: {} });
  view();
  fireEvent.click(await screen.findByRole('button', { name: 'Publish' }));
  fill(/Reason/, ' checked ');
  await pick(/Evidence/, 'Plan version 1');
  const button = screen.getByRole('button', { name: 'Publish' });
  fireEvent.click(button);
  fireEvent.click(button);
  await waitFor(() => expect(api.post).toHaveBeenCalledTimes(1));
  const intent = api.post.mock.calls[0][1].intent_id;
  expect(api.post).toHaveBeenCalledWith(`${PATH}/other/review`, {
    decision: 'approve', reason: 'checked', evidence_ref: 'plan:e1', organization_id: 'school',
    intent_id: intent, reviewed_version: 2,
  }, { headers: { 'Idempotency-Key': intent } });
});

it('J085 offers no publication of an older draft, of an unlisted name, or to the drafter', async () => {
  api.get.mockImplementation(server({
    mayReview: true,
    rows: [
      draft('older', { newest: false }),
      draft('unlisted', { payload: { attachmentId: 'gone', partnerId: 'p1' } }),
    ],
  }));
  view();
  expect(await screen.findAllByRole('button', { name: 'Reject' })).toHaveLength(2);
  expect(screen.queryByRole('button', { name: 'Publish' })).toBeNull();
});

it('J085 offers no decision when the list answers that the caller is not the approver', async () => {
  api.get.mockImplementation(server({ rows: [draft('other')] }));
  view();
  expect(await screen.findByText('Waiting for review')).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Reject' })).toBeNull();
  expect(screen.queryByRole('button', { name: 'Publish' })).toBeNull();
});

it('J085 reads every page of a picker and drafts by picking, with one intent after a lost answer', async () => {
  api.get.mockImplementation(server());
  api.post.mockRejectedValueOnce(new Error('lost')).mockResolvedValue({ data: {} });
  view(true);
  await pick(/Attachment/, 'First site');
  await waitFor(() => expect(screen.getByRole('button', { name: 'Draft a record' })).toBeEnabled());
  const once = async () => {
    fireEvent.click(screen.getByRole('button', { name: 'Draft a record' }));
    await pick(/Industry partner/, 'Second page partner');
    await pick(/Evidence/, 'Plan version 1');
    fireEvent.change(screen.getByLabelText(/Effective from/), { target: { value: '2026-03-01T08:00' } });
    fill(/Reason/, 'checked');
    fireEvent.click(screen.getByRole('button', { name: 'Save draft' }));
  };
  await once();
  await waitFor(() => expect(api.post).toHaveBeenCalledTimes(1));
  await waitFor(() => expect(screen.getByRole('button', { name: 'Cancel' })).toBeEnabled());
  fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
  await once();
  await waitFor(() => expect(api.post).toHaveBeenCalledTimes(2));
  const [first, second] = api.post.mock.calls;
  expect(first[0]).toBe(PATH);
  expect(first[1]).toMatchObject({
    organization_id: 'school', attachment_id: 'a1', partner_id: 'p2', evidence_ref: 'plan:e1', base_version: 2,
  });
  expect(second[1]).toEqual(first[1]);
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

it('J085 keeps one intent for one content when the form is closed after a lost answer', async () => {
  const submit = vi.fn(async (_values: Record<string,string>, _id: string) => { throw new Error('lost'); });
  const intents = new Map<string, string>();
  const form = () => render(<QueryClientProvider client={new QueryClient()}><FieldsDialog title="Draft" intents={intents} fields={[{ name: 'reason', label: 'Reason' }]} submitLabel="Save" onClose={vi.fn()} invalidate={['school']} onSubmit={submit} /></QueryClientProvider>);
  for (const i of [1, 2]) {
    const opened = form();
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'same' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(submit).toHaveBeenCalledTimes(i));
    opened.unmount();
  }
  expect(submit.mock.calls[0][1]).toBe(submit.mock.calls[1][1]);
});
