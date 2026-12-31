/** b1229 AC-7: the grant list is filtered by a person chosen from the server's people list. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { GrantListPanel } from '@/pages/admin/role-grants/GrantListPanel';

const mocks = vi.hoisted(() => ({ get: vi.fn() }));
vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: { get: mocks.get } }));

const SCHOOL = '11111111-1111-4111-8111-111111111111';
const PERSON = '22222222-2222-4222-8222-222222222222';
const emptyMeta = { total: 0, page: 1, limit: 25, hasMore: false };

function answer(candidates: () => Promise<unknown>) {
  mocks.get.mockImplementation((url: string) =>
    url === '/access/role-grants/candidates'
      ? candidates()
      : Promise.resolve({ data: { data: [], meta: emptyMeta } })
  );
}
const people =
  (hasMore = false) =>
  () =>
    Promise.resolve({
      data: {
        data: [{ id: PERSON, display_name: 'Maria Teacher' }],
        meta: { ...emptyMeta, total: 1, hasMore },
      },
    });

function mount() {
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <GrantListPanel school={SCHOOL} tenant="tenant" online canRevoke onRevoke={() => undefined} />
    </QueryClientProvider>
  );
}

describe('b1229 grant list person filter', () => {
  beforeEach(() => mocks.get.mockReset());
  afterEach(cleanup);

  it('chooses the person from the people list and filters by that person', async () => {
    answer(people());
    mount();
    await screen.findByRole('option', { name: 'Maria Teacher' });
    fireEvent.change(screen.getByLabelText('Person'), { target: { value: PERSON } });
    await waitFor(() =>
      expect(mocks.get).toHaveBeenCalledWith('/access/role-grants', {
        params: { page: 1, limit: 25, status: 'active', principalId: PERSON },
      })
    );
    expect(screen.queryByLabelText('Person principal ID')).not.toBeInTheDocument();
  });

  it('searches by name and keeps the chosen person when the search no longer lists them', async () => {
    answer(people(true));
    mount();
    await screen.findByRole('option', { name: 'Maria Teacher' });
    expect(screen.getByText(/Search by name to find others/)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Person'), { target: { value: PERSON } });
    answer(() => Promise.resolve({ data: { data: [], meta: emptyMeta } }));
    fireEvent.change(screen.getByLabelText('Find a person to filter by'), {
      target: { value: 'zed' },
    });
    await waitFor(() =>
      expect(mocks.get).toHaveBeenCalledWith('/access/role-grants/candidates', {
        params: { schoolId: SCHOOL, q: 'zed', page: 1, limit: 25 },
      })
    );
    expect(screen.getByRole('option', { name: 'Maria Teacher' })).toBeInTheDocument();
    expect(screen.getByLabelText('Person')).toHaveValue(PERSON);
  });

  it('says the people list could not load and retries it, never showing it as empty', async () => {
    answer(() => Promise.reject(new Error('down')));
    mount();
    expect(await screen.findByText('Could not load. Try again.')).toBeInTheDocument();
    answer(people());
    fireEvent.click(screen.getByRole('button', { name: 'Retry people list' }));
    expect(await screen.findByRole('option', { name: 'Maria Teacher' })).toBeInTheDocument();
  });
});
