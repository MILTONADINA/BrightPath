import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { expect, it, vi } from 'vitest';
import { FieldsDialog } from '@/components/governed/FieldsDialog';
import { PlacementRecordTab } from './PlacementRecordTab';

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'author' } }) }));
const path = '/tvet/placement-record-requests';
const draft = (id: string, attachmentId: string, over: Record<string, unknown> = {}) => ({
  id, author_id: 'colleague', decision: null,
  payload: { attachmentId, partnerId: 'p1', baseVersion: 0, withdrawn: false }, ...over,
});
/** The two lookups name a1 and a2 with one partner; everything else is the request list. */
const server = (rows: unknown[], next: string | null = null) => async (url: string) => {
  if (url === '/tvet/attachments') return { data: [
    { id: 'a1', company_name: 'First site' }, { id: 'a2', company_name: 'Second site' },
  ] };
  if (url === '/tvet/partners') return { data: { data: [{ id: 'p1', company_name: 'Partner' }] } };
  return { data: { data: rows, next_cursor: next } };
};
const view = () => render(
  <QueryClientProvider client={new QueryClient()}><PlacementRecordTab organizationId="school" mayDraft={false} mayReview /></QueryClientProvider>,
);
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
  api.get.mockImplementation(server([
    draft('self', 'a1', { author_id: 'author' }),
    draft('other', 'a2'),
  ]));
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

const cases: [string, unknown[], string | null][] = [
  ['two drafts wait for one attachment and none is known newest',
    [draft('x', 'a1'), draft('y', 'a1')], null],
  ['the draft was made against a version that is no longer published',
    [draft('old', 'a1'), draft('done', 'a1', { decision: 'approve' })], null],
  ['the draft names an attachment no list returns', [draft('z', 'gone')], null],
  ['more requests are still unread', [draft('one', 'a1')], 'one'],
];

it.each(cases)('J085 offers no publication when %s', async (_, rows, next) => {
  api.get.mockImplementation(server(rows, next));
  view();
  expect((await screen.findAllByRole('button', { name: 'Reject' })).length).toBeGreaterThan(0);
  await waitFor(() => expect(api.get).toHaveBeenCalledWith('/tvet/partners', { params: { limit: 100 } }));
  expect(screen.queryByRole('button', { name: 'Publish' })).toBeNull();
});

it('J085 offers the draft made against the published version', async () => {
  api.get.mockImplementation(server([
    draft('next', 'a1', { payload: { attachmentId: 'a1', partnerId: 'p1', baseVersion: 1 } }),
    draft('done', 'a1', { decision: 'approve' }),
  ]));
  view();
  expect(await screen.findByRole('button', { name: 'Publish' })).toBeTruthy();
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
