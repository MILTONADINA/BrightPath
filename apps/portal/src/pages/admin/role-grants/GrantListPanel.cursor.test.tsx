/**
 * G4.2: GET /access/role-grants is a LIVE_KEYSET list (no page number, no total).
 * The panel forwards the server's meta.nextCursor unchanged, drops the cursor on
 * any filter change, and restarts at the first page when the server refuses a
 * cursor (PAGE.CURSOR.INVALID) instead of showing an error wall.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { GrantListPanel } from './GrantListPanel';

const mocks = vi.hoisted(() => ({ get: vi.fn() }));
vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: { get: mocks.get } }));

const SCHOOL = '11111111-1111-4111-8111-111111111111';
const PRINCIPAL = '22222222-2222-4222-8222-222222222222';
const CURSOR_PAGE_2 = 'opaque.cursor.page2';

const grant = (id: string) => ({
  id, principal_id: PRINCIPAL, principal_display_name: `Person ${id}`, role: 'teacher', school_id: SCHOOL,
  operations: [], effective_from: '2026-01-01T00:00:00.000Z', effective_to: null,
  granted_by: { id: 'grantor', display_name: null }, granted_at: '2026-01-01T00:00:00.000Z',
  state: 'ACTIVE', revoked_at: null, revocation_reason: null,
});
const page = (id: string, nextCursor: string | null) => ({
  data: { data: [grant(id)], meta: { pagination: 'LIVE_KEYSET', nextCursor, limit: 25, hasMore: nextCursor !== null } },
});
const refusal = { response: { status: 400, data: { error: { code: 'PAGE.CURSOR.INVALID' } } } };

const lastParams = () => {
  const calls = mocks.get.mock.calls;
  return calls[calls.length - 1][1].params as Record<string, unknown>;
};

function mount() {
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <GrantListPanel school={SCHOOL} tenant="tenant" online canRevoke={false} onRevoke={() => undefined} />
  </QueryClientProvider>);
}

beforeEach(() => {
  vi.clearAllMocks();
});
afterEach(cleanup);

describe('role-grant list cursor binding (G4.2)', () => {
  it('the first request sends no cursor and no page number', async () => {
    mocks.get.mockResolvedValue(page('first', CURSOR_PAGE_2));
    mount();
    expect(await screen.findByText('Person first')).toBeTruthy();
    expect(lastParams()).not.toHaveProperty('cursor');
    expect(lastParams()).not.toHaveProperty('page');
    expect(screen.getByText('Page 1')).toBeTruthy();
  });

  it('Next sends the server cursor unchanged, and Previous returns to the first page', async () => {
    mocks.get.mockResolvedValueOnce(page('first', CURSOR_PAGE_2)).mockResolvedValueOnce(page('second', null));
    mount();
    await screen.findByText('Person first');
    fireEvent.click(screen.getByRole('button', { name: 'Next access page' }));
    expect(await screen.findByText('Person second')).toBeTruthy();
    expect(lastParams().cursor).toBe(CURSOR_PAGE_2);
    expect(lastParams()).not.toHaveProperty('page');
    mocks.get.mockResolvedValue(page('first', CURSOR_PAGE_2));
    fireEvent.click(screen.getByRole('button', { name: 'Previous access page' }));
    expect(await screen.findByText('Person first')).toBeTruthy();
    expect(lastParams()).not.toHaveProperty('cursor');
  });

  it('a filter change drops the cursor and returns to the first page', async () => {
    mocks.get.mockResolvedValue(page('first', CURSOR_PAGE_2));
    mount();
    await screen.findByText('Person first');
    fireEvent.click(screen.getByRole('button', { name: 'Next access page' }));
    await screen.findByText('Page 2');
    fireEvent.change(screen.getByLabelText('Access status'), { target: { value: 'revoked' } });
    await screen.findByText('Page 1');
    expect(lastParams().status).toBe('revoked');
    expect(lastParams()).not.toHaveProperty('cursor');
    fireEvent.change(screen.getByLabelText('Person principal ID'), { target: { value: PRINCIPAL } });
    await screen.findByText('Page 1');
    expect(lastParams().principalId).toBe(PRINCIPAL);
    expect(lastParams()).not.toHaveProperty('cursor');
  });

  it('a refused cursor restarts at the first page and shows the list, not an error', async () => {
    mocks.get
      .mockResolvedValueOnce(page('first', CURSOR_PAGE_2))
      .mockRejectedValueOnce(refusal)
      .mockResolvedValue(page('restarted', CURSOR_PAGE_2));
    mount();
    await screen.findByText('Person first');
    fireEvent.click(screen.getByRole('button', { name: 'Next access page' }));
    expect(await screen.findByText('Person restarted')).toBeTruthy();
    expect(lastParams()).not.toHaveProperty('cursor');
    expect(screen.getByText('Page 1')).toBeTruthy();
    expect(screen.queryByText(/Could not load access grants/)).toBeNull();
  });

  it('a non-cursor failure still shows the retry alert', async () => {
    mocks.get.mockRejectedValueOnce({ response: { status: 500, data: { error: { code: 'INTERNAL' } } } });
    mount();
    expect(await screen.findByText(/Could not load access grants/)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Retry access list' })).toBeTruthy();
  });
});
