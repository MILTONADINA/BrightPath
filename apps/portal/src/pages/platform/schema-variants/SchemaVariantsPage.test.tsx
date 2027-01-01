/** Feature 24 SV-4 (J126): the variant form's intent id and the hidden older draft. */
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import SchemaVariantsPage from './SchemaVariantsPage';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/backend-api', () => ({ backendApi: api }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: { id: 'me' } }) }));

const row = (id: string, name: string, isNewest: boolean) => ({
  id, name, version: '2027', kind: 'curriculum', code: 'c1', availability: 'admitted',
  institution_types: ['PRIMARY'], effective_from: '2027-01-01T00:00:00.000Z', reason: 'r',
  supersedes_variant_id: null, drafted_by: 'other', is_newest: isNewest,
});
const page = (data: unknown[]) => ({ data: { data, meta: { complete: true, nextCursor: null } } });

beforeEach(() => {
  api.get.mockReset();
  api.post.mockReset();
  api.get.mockImplementation((url: string) => Promise.resolve(
    page(url.endsWith('/drafts') ? [row('d1', 'Older', false), row('d2', 'Newer', true)] : [])));
});

const mount = () => render(
  <QueryClientProvider client={new QueryClient()}><SchemaVariantsPage /></QueryClientProvider>);

const sentIds = () => api.post.mock.calls.map(call => (call[1] as { intent_id: string }).intent_id);

async function fillDraft() {
  const user = userEvent.setup();
  fireEvent.click(screen.getByRole('button', { name: 'New draft' }));
  const dialog = screen.getByRole('dialog');
  const pick = async (label: RegExp, option: string) => {
    await user.click(within(dialog).getByRole('combobox', { name: label }));
    await user.click(await screen.findByRole('option', { name: option }));
  };
  await pick(/Kind/, 'Curriculum');
  await pick(/Availability/, 'Available to matching schools');
  fireEvent.click(within(dialog).getAllByRole('checkbox')[0]);
  const type = (label: RegExp, value: string) =>
    fireEvent.change(within(dialog).getByLabelText(label), { target: { value } });
  type(/^Name/, 'Variant');
  type(/^Version/, '1');
  type(/Effective from/, '2027-01-01T09:00');
  type(/Reason for this version/, 'first');
  return { dialog, type };
}

describe('operator schema variant screen (J126)', () => {
  it('offers publication of the newest draft only', async () => {
    mount();
    expect(await screen.findByText(/Newer · 2027/)).toBeInTheDocument();
    expect(screen.getByText(/A newer draft of this line exists/)).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: 'Review for publication' })).toHaveLength(1);
  });

  it('keeps one intent for one content through a refusal and an undone edit', async () => {
    api.post.mockRejectedValue(Object.assign(new Error('http'), {
      isAxiosError: true, response: { status: 409, data: {}, headers: {} },
    }));
    mount();
    const { dialog, type } = await fillDraft();
    const send = async (reason: string, count: number) => {
      type(/Reason for this version/, reason);
      const button = within(dialog).getByRole('button', { name: 'Save draft' });
      await waitFor(() => expect(button).toBeEnabled());
      fireEvent.click(button);
      await waitFor(() => expect(api.post).toHaveBeenCalledTimes(count));
    };
    await send('first', 1);
    await send('second', 2);
    await send('first', 3);
    const ids = sentIds();
    expect(ids[2]).toBe(ids[0]);
    expect(ids[1]).not.toBe(ids[0]);
  });

  it('retries a lost answer with the same intent', async () => {
    api.post.mockRejectedValue(new Error('network'));
    mount();
    const { dialog } = await fillDraft();
    fireEvent.click(within(dialog).getByRole('button', { name: 'Save draft' }));
    fireEvent.click(await within(dialog).findByRole('button', { name: 'Retry same request' }));
    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(2));
    expect(sentIds()[1]).toBe(sentIds()[0]);
  });
});
