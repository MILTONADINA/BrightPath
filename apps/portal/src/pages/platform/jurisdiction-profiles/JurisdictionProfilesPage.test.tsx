import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import JurisdictionProfilesPage from './JurisdictionProfilesPage';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/backend-api', () => ({ backendApi: api }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: { id: 'me' } }) }));

const page = (data: unknown[]) => ({ data: { pagination: 'LIVE_KEYSET', data, meta: { complete: true, nextCursor: null } } });

beforeEach(() => {
  api.get.mockReset();
  api.post.mockReset();
  api.get.mockImplementation((url: string, { params }: { params: { tenant_id?: string } }) => {
    if (url.endsWith('/tenants')) {
      return Promise.resolve(page([{ id: 't1', name: 'Acacia' }, { id: 't2', name: 'Baobab' }]));
    }
    if (url.endsWith('/drafts') && params.tenant_id === 't1') {
      return Promise.resolve(page([{ id: 'd1', matrix_version: 'acacia-only', country_code: 'ZZ',
        effective_from: '2026-01-01T00:00:00Z', supplied_by: 'counsel', drafted_by: 'me' }]));
    }
    return Promise.resolve(page([]));
  });
});

async function pick(name: string) {
  const user = userEvent.setup();
  await waitFor(() => expect(screen.getByRole('combobox', { name: 'Institution' })).not.toHaveAttribute('aria-disabled', 'true'));
  await user.click(screen.getByRole('combobox', { name: 'Institution' }));
  await user.click(await screen.findByRole('option', { name }));
}

function mount() {
  render(<QueryClientProvider client={new QueryClient()}><JurisdictionProfilesPage /></QueryClientProvider>);
}

describe('jurisdiction profiles screen (JP-4)', () => {
  it('picks the institution, offers no publish to the drafter and never shows another list', async () => {
    mount();
    await pick('Acacia');
    expect(await screen.findByText(/acacia-only/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Review for publication' })).toBeNull();
    await pick('Baobab');
    expect(screen.queryByText(/acacia-only/)).toBeNull();
    expect(await screen.findByText('No drafts have been created.')).toBeInTheDocument();
  });

  it('keeps one intent for one content through a lost answer and an undone edit', async () => {
    api.post.mockRejectedValue(new Error('network'));
    mount();
    await pick('Acacia');
    fireEvent.click(screen.getByRole('button', { name: 'New draft' }));
    const form = screen.getByRole('form', { name: 'Draft profile' });
    const type = (label: RegExp, value: string) =>
      fireEvent.change(within(form).getByLabelText(label), { target: { value } });
    type(/Country code/, 'zz');
    type(/Matrix version/, 'v1');
    type(/Rights deadline/, 'm#r');
    type(/Retention reference/, 'm#k');
    type(/Who supplied/, 'counsel');
    type(/Effective from/, '2027-01-01T09:00');
    type(/^Reason/, 'first');
    const send = async (count: number) => {
      fireEvent.click(within(form).getByRole('button', { name: 'Save draft' }));
      await waitFor(() => expect(api.post).toHaveBeenCalledTimes(count));
      await waitFor(() => expect(within(form).getByRole('button', { name: 'Save draft' })).toBeEnabled());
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

  it('says the function is not available yet when the server refuses it, and offers no form', async () => {
    api.get.mockRejectedValue(Object.assign(new Error('http'), {
      isAxiosError: true, response: { status: 404, data: { error: { code: 'RELEASE.OPERATION.DISABLED' } }, headers: {} },
    }));
    render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <JurisdictionProfilesPage />
    </QueryClientProvider>);
    expect(await screen.findByText('This function is not available yet.')).toBeInTheDocument();
    expect(screen.queryByRole('combobox', { name: 'Institution' })).toBeNull();
  });
});
