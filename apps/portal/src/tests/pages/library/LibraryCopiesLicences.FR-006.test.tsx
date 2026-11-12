import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { toHaveNoViolations } from 'jest-axe';
import { runAxe } from '@/tests/setup/axe-helper';
import type { LibraryCopy, LibraryLicence } from '@/lib/api/library/copies-licences';

expect.extend(toHaveNoViolations);

const api = vi.hoisted(() => ({
  fetchLibraryCopiesPage: vi.fn(),
  fetchLibraryLicencesPage: vi.fn(),
  registerLibraryCopy: vi.fn(),
  retireLibraryCopy: vi.fn(),
  registerLibraryLicence: vi.fn(),
}));
const reads = vi.hoisted(() => ({ fetchCopyCustodyPage: vi.fn() }));
let online = true;

vi.mock('@/lib/api/library/reads', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/api/library/reads')>()),
  ...reads,
}));

vi.mock('@/lib/api/library/copies-licences', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/api/library/copies-licences')>()),
  ...api,
}));
vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => online }));
vi.mock('@/hooks/useLibraryCatalogue', () => ({
  useLibraryCatalogue: () => ({
    data: { pages: [{ titles: [{ id: 't1', title: 'ሰዓሊው እና ወንዙ', language: 'am' }] }] },
  }),
}));

import LibraryCopiesLicences from '@/pages/library/LibraryCopiesLicences';

const copy = (over: Partial<LibraryCopy> = {}): LibraryCopy => ({
  id: 'c1',
  title_id: 't1',
  copy_identifier: 'C-001',
  condition: 'good',
  status: 'available',
  custody_version: 3,
  retired_at: null,
  ...over,
});
const licence = (over: Partial<LibraryLicence> = {}): LibraryLicence => ({
  id: 'l1',
  entitlement_ref: 'ENT-42',
  concurrency_limit: 5,
  expires_at: '2099-01-31T23:59:59Z',
  version: 1,
  active_seats: 2,
  ...over,
});
const page = <T,>(rows: T[], over: object = {}) => ({ rows, nextCursor: null, total: rows.length, ...over });
const httpError = (status: number, code: string, requestId?: string) => ({
  response: { status, data: { error: { code } }, headers: requestId ? { 'x-request-id': requestId } : {} },
});

function renderView() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <LibraryCopiesLicences />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  online = true;
  Object.values(api).forEach((fn) => fn.mockReset());
  reads.fetchCopyCustodyPage.mockReset();
  api.fetchLibraryCopiesPage.mockResolvedValue(page([copy()]));
  api.fetchLibraryLicencesPage.mockResolvedValue(page([licence()]));
});

describe('FR-006 copies and licences states', () => {
  it('FR-006 loading shows named skeleton regions', () => {
    api.fetchLibraryCopiesPage.mockReturnValue(new Promise(() => undefined));
    api.fetchLibraryLicencesPage.mockReturnValue(new Promise(() => undefined));
    renderView();
    const statuses = screen.getAllByRole('status');
    expect(statuses.some((s) => s.textContent?.includes('Loading copies'))).toBe(true);
    expect(statuses.some((s) => s.textContent?.includes('Loading licences'))).toBe(true);
  });

  it('FR-006 copies show condition and custody as text, licences show seat limit and expiry', async () => {
    renderView();
    const copies = await screen.findByRole('table', { name: 'Physical copies' });
    expect(within(copies).getByRole('rowheader', { name: 'C-001' })).toBeTruthy();
    expect(within(copies).getByText('Good')).toBeTruthy();
    expect(within(copies).getByText('In circulation')).toBeTruthy();
    expect(within(copies).getByText('Custody version 3')).toBeTruthy();
    const licences = await screen.findByRole('table', { name: 'Digital licences' });
    expect(within(licences).getByText('Seat limit: 5')).toBeTruthy();
    expect(within(licences).getByText('Seats in use: 2 of 5')).toBeTruthy();
    expect(within(licences).getByText(/^Expires /)).toBeTruthy();
  });

  it('FR-006 custody history of a chosen copy lists every transition with its version', async () => {
    reads.fetchCopyCustodyPage.mockResolvedValue(
      page([
        { id: 't2', copy_id: 'c1', version: 2, event: 'on_loan', condition: 'good', created_at: '2026-11-10T09:00:00Z' },
        { id: 't1', copy_id: 'c1', version: 1, event: 'registered', condition: 'good', created_at: '2026-11-01T09:00:00Z' },
      ]),
    );
    renderView();
    const section = (await screen.findByRole('heading', { name: 'Custody history' })).parentElement as HTMLElement;
    expect(reads.fetchCopyCustodyPage).not.toHaveBeenCalled();
    fireEvent.mouseDown(within(section).getByRole('combobox', { name: 'Copy' }));
    fireEvent.click(within(screen.getByRole('listbox')).getByRole('option', { name: 'C-001' }));
    const list = await within(section).findByRole('list', { name: 'Custody changes' });
    expect(within(list).getByText('Version 2: Lent out, condition good')).toBeTruthy();
    expect(within(list).getByText('Version 1: Registered, condition good')).toBeTruthy();
    expect(reads.fetchCopyCustodyPage).toHaveBeenCalledWith('c1', null);
  });

  it('FR-006 empty lists say so and show no table', async () => {
    api.fetchLibraryCopiesPage.mockResolvedValue(page([]));
    api.fetchLibraryLicencesPage.mockResolvedValue(page([]));
    renderView();
    expect(await screen.findByText('No copies registered yet')).toBeTruthy();
    expect(await screen.findByText('No licences registered yet')).toBeTruthy();
    expect(screen.queryByRole('table')).toBeNull();
  });

  it('FR-006 partial pages say how many are shown and load more on request', async () => {
    api.fetchLibraryCopiesPage.mockResolvedValue(page([copy()], { nextCursor: 'n1', total: 40 }));
    renderView();
    expect(await screen.findByText('Showing 1 of 40 copies.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Load more copies' }));
    await waitFor(() => expect(api.fetchLibraryCopiesPage).toHaveBeenCalledWith('n1'));
  });

  it('FR-006 an error shows the request id and a retry', async () => {
    api.fetchLibraryCopiesPage.mockRejectedValue(httpError(500, 'INTERNAL_SERVER_ERROR', 'req-9'));
    renderView();
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('The copies could not be loaded');
    expect(alert).toHaveTextContent('Request ID: req-9');
    expect(within(alert).getByRole('button', { name: 'Try again' })).toBeTruthy();
  });

  it('FR-006 a 403 renders the denied state, not empty', async () => {
    api.fetchLibraryCopiesPage.mockRejectedValue(httpError(403, 'FORBIDDEN'));
    api.fetchLibraryLicencesPage.mockRejectedValue(httpError(403, 'FORBIDDEN'));
    renderView();
    const alerts = await screen.findAllByRole('alert');
    expect(alerts[0]).toHaveTextContent('Access denied');
    expect(screen.queryByText('No copies registered yet')).toBeNull();
  });

  it('FR-006 the release-gate 404 is denied, not "not found"', async () => {
    api.fetchLibraryCopiesPage.mockRejectedValue(httpError(404, 'LIBRARY_NOT_RELEASED'));
    renderView();
    expect((await screen.findAllByRole('alert'))[0]).toHaveTextContent('Access denied');
  });

  it('FR-006 offline shows the nothing-queued banner and disables every action', async () => {
    online = false;
    renderView();
    await screen.findByRole('table', { name: 'Physical copies' });
    expect(screen.getAllByRole('status').some((s) => /Nothing is saved or queued/.test(s.textContent ?? ''))).toBe(true);
    expect(screen.getByRole('button', { name: 'Register a copy' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Retire copy C-001' })).toBeDisabled();
  });

  it('FR-006 retire sends the read custody version and an intent id, then shows success', async () => {
    api.retireLibraryCopy.mockResolvedValue(copy({ status: 'retired' }));
    renderView();
    fireEvent.click(await screen.findByRole('button', { name: 'Retire copy C-001' }));
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Retire copy' }));
    await waitFor(() => expect(api.retireLibraryCopy).toHaveBeenCalledTimes(1));
    const [sent, intentId] = api.retireLibraryCopy.mock.calls[0];
    expect(sent).toMatchObject({ id: 'c1', custody_version: 3 });
    expect(intentId).toMatch(/^[0-9a-f-]{36}$/);
    expect(await screen.findByText('Copy C-001 retired.')).toBeTruthy();
  });

  it('FR-006 a stale custody version shows the conflict state with a reload action', async () => {
    api.retireLibraryCopy.mockRejectedValue(httpError(409, 'STALE_VERSION'));
    renderView();
    fireEvent.click(await screen.findByRole('button', { name: 'Retire copy C-001' }));
    const dialog = screen.getByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Retire copy' }));
    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      'This copy changed since you loaded the list. Reload the list and try again.',
    );
    expect(within(dialog).getByRole('button', { name: 'Reload the list' })).toBeTruthy();
  });

  it('FR-006 a retry of an unanswered retire reuses the same intent id', async () => {
    api.retireLibraryCopy.mockRejectedValue(new Error('Network Error'));
    renderView();
    fireEvent.click(await screen.findByRole('button', { name: 'Retire copy C-001' }));
    const dialog = screen.getByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Retire copy' }));
    expect(await within(dialog).findByRole('alert')).toHaveTextContent('We could not confirm this');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Retire copy' }));
    await waitFor(() => expect(api.retireLibraryCopy).toHaveBeenCalledTimes(2));
    expect(api.retireLibraryCopy.mock.calls[1][1]).toBe(api.retireLibraryCopy.mock.calls[0][1]);
  });

  it('FR-006 the populated and denied screens have no axe violations', async () => {
    const populated = renderView();
    await screen.findByRole('table', { name: 'Physical copies' });
    expect(await runAxe(populated.container)).toHaveNoViolations();
    populated.unmount();
    api.fetchLibraryCopiesPage.mockRejectedValue(httpError(403, 'FORBIDDEN'));
    const denied = renderView();
    await screen.findAllByRole('alert');
    expect(await runAxe(denied.container)).toHaveNoViolations();
  });
});
