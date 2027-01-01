import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import LegalHoldsPage from './LegalHoldsPage';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
const auth = vi.hoisted(() => ({ school: 'school-a' }));
vi.mock('@/lib/backend-api', () => ({ backendApi: api }));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ user: { id: 'me' }, getCurrentOrganizationId: () => auth.school }),
}));

const draft = (id: string, created: string, ground: string, by = 'other') => ({
  id, subject_ref: 'p1', subject_name: 'Asha Held', ground, authority: 'court', reason: 'r', expires_at: null, drafted_by: by, created_at: created,
});
const meta = { complete: true, nextCursor: null };
const disabled = () => Object.assign(new Error('http'), {
  isAxiosError: true, response: { status: 404, data: { error: { code: 'RELEASE.OPERATION.DISABLED' } }, headers: {} },
});

beforeEach(() => {
  auth.school = 'school-a';
  api.get.mockReset();
  api.post.mockReset();
  api.get.mockImplementation((url: string, { params }: { params: { organization_id: string; kind?: string } }) => {
    const here = params.organization_id === 'school-a';
    if (url.endsWith('/people')) {
      const data = here && params.kind === 'learner' ? [{ subject_ref: 'p1', name: 'Asha' }] : [];
      return Promise.resolve({ data: { data, next_cursor: null } });
    }
    if (url.endsWith('/drafts')) {
      const data = here ? [draft('d1', '2027-01-01', 'older'), draft('d2', '2027-01-02', 'newer')] : [];
      return Promise.resolve({ data: { data, meta } });
    }
    const data = here ? [{ id: 'h1', subject_ref: 'p1', subject_name: 'Asha Held', ground: 'mine', authority: 'court',
      expires_at: null, placed_by: 'me', in_force: true }] : [];
    return Promise.resolve({ data: { data, meta } });
  });
});

const tree = (client: QueryClient) => <QueryClientProvider client={client}><LegalHoldsPage /></QueryClientProvider>;

describe('legal holds screen (LH-1, LH-5)', () => {
  it('offers only the newest draft, no lift to the placer, and never another school`s list', async () => {
    const client = new QueryClient();
    const view = render(tree(client));
    const drafts = await screen.findByRole('region', { name: 'Holds awaiting publication' });
    expect(await within(drafts).findByText(/newer/)).toBeInTheDocument();
    expect(within(drafts).queryByText(/older/)).toBeNull();
    expect(await screen.findByText(/You placed this/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Lift' })).toBeNull();
    auth.school = 'school-b';
    view.rerender(tree(client));
    expect(screen.queryByText(/newer/)).toBeNull();
    expect(await screen.findByText('No hold is in force.')).toBeInTheDocument();
  });

  it('picks the person and keeps one intent for one content through a lost answer and an undone edit', async () => {
    api.post.mockRejectedValue(new Error('network'));
    const user = userEvent.setup();
    render(tree(new QueryClient()));
    const form = screen.getByRole('form', { name: 'Place a hold' });
    await waitFor(() => expect(within(form).getByRole('combobox', { name: /Person/ }))
      .not.toHaveAttribute('aria-disabled', 'true'));
    await user.click(within(form).getByRole('combobox', { name: /Person/ }));
    await user.click(await screen.findByRole('option', { name: 'Asha' }));
    const type = (label: RegExp, value: string) =>
      fireEvent.change(within(form).getByLabelText(label), { target: { value } });
    type(/Ground/, 'g');
    type(/Authority that/, 'court');
    type(/^Reason/, 'first');
    const save = () => within(form).getByRole('button', { name: 'Save hold for publication' });
    const send = async (count: number) => {
      fireEvent.click(save());
      await waitFor(() => expect(api.post).toHaveBeenCalledTimes(count));
      await waitFor(() => expect(save()).toBeEnabled());
    };
    await send(1);
    type(/^Reason/, 'second');
    await send(2);
    type(/^Reason/, 'first');
    await send(3);
    const ids = api.post.mock.calls.map(call => (call[1] as { intent_id: string }).intent_id);
    expect(ids[2]).toBe(ids[0]);
    expect(ids[1]).not.toBe(ids[0]);
  });

  it('names each row from the record, not from the first page of the pick list', async () => {
    render(tree(new QueryClient()));
    expect(await screen.findAllByText(/Asha Held/)).toHaveLength(2);
  });

  it('keeps one publish intent for one draft through a lost answer', async () => {
    api.post.mockRejectedValue(new Error('network'));
    render(tree(new QueryClient()));
    const button = await screen.findByRole('button', { name: 'Publish hold' });
    for (const count of [1, 2]) {
      await waitFor(() => expect(button).toBeEnabled());
      fireEvent.click(button);
      await waitFor(() => expect(api.post).toHaveBeenCalledTimes(count));
    }
    const ids = api.post.mock.calls.map(call => (call[1] as { intent_id: string }).intent_id);
    expect(ids[1]).toBe(ids[0]);
  });

  it('keeps one lift intent for one content through a lost answer and an undone edit', async () => {
    api.get.mockImplementation((url: string) => Promise.resolve({ data: url.endsWith('/people')
      ? { data: [], next_cursor: null }
      : { data: url.endsWith('/drafts') ? [] : [{ id: 'h2', subject_ref: 'p1', subject_name: 'Asha Held',
        ground: 'g', authority: 'court', expires_at: null, placed_by: 'other', in_force: true }], meta } }));
    api.post.mockRejectedValue(new Error('network'));
    render(tree(new QueryClient()));
    fireEvent.click(await screen.findByRole('button', { name: 'Lift' }));
    const form = screen.getByRole('form', { name: 'Lift hold' });
    const type = (label: RegExp, value: string) =>
      fireEvent.change(within(form).getByLabelText(label), { target: { value } });
    type(/Evidence/, 'e1');
    const send = async (reason: string, count: number) => {
      type(/Reason for lifting/, reason);
      const button = within(form).getByRole('button', { name: 'Lift hold' });
      await waitFor(() => expect(button).toBeEnabled());
      fireEvent.click(button);
      await waitFor(() => expect(api.post).toHaveBeenCalledTimes(count));
    };
    await send('first', 1);
    await send('second', 2);
    await send('first', 3);
    const ids = api.post.mock.calls.map(call => (call[1] as { intent_id: string }).intent_id);
    expect(ids[2]).toBe(ids[0]);
    expect(ids[1]).not.toBe(ids[0]);
  });

  it('says the function is not available yet when the server refuses it, and offers no form', async () => {
    api.get.mockRejectedValue(disabled());
    render(tree(new QueryClient({ defaultOptions: { queries: { retry: false } } })));
    expect(await screen.findByText('This function is not available yet.')).toBeInTheDocument();
    expect(screen.queryByRole('form', { name: 'Place a hold' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Try again' })).toBeNull();
  });
});
