import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { toHaveNoViolations } from 'jest-axe';
import { runAxe } from '@/tests/setup/axe-helper';
import type { LibraryLossFact } from '@/lib/api/library/losses';

expect.extend(toHaveNoViolations);

const lists = vi.hoisted(() => ({ fetchLibraryCopiesPage: vi.fn(), fetchLibraryLicencesPage: vi.fn() }));
const loss = vi.hoisted(() => ({ recordLibraryLoss: vi.fn(), reviewLibraryLoss: vi.fn(), correctLibraryLoss: vi.fn() }));
const reads = vi.hoisted(() => ({ fetchLossRecordsPage: vi.fn() }));
let online = true;

vi.mock('@/lib/api/library/reads', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/api/library/reads')>()),
  ...reads,
}));

vi.mock('@/lib/api/library/copies-licences', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/api/library/copies-licences')>()),
  ...lists,
}));
vi.mock('@/lib/api/library/losses', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/api/library/losses')>()),
  ...loss,
}));
vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => online }));

import LibraryLossDamage from '@/pages/library/LibraryLossDamage';

const LOSS = '33333333-3333-4333-8333-333333333333';
const copyRow = { id: 'c1', title_id: 't1', copy_identifier: 'C-001', condition: 'good', status: 'available', custody_version: 2, retired_at: null };
const page = (rows: unknown[]) => ({ rows, nextCursor: null, total: rows.length });
const fact = (over: Partial<LibraryLossFact> = {}): LibraryLossFact => ({
  id: LOSS, loss_id: LOSS, version: 1, event: 'recorded', kind: 'damaged', decision: null, copy_id: 'c1',
  note: null, reason: null, supersedes_version: null, created_at: '2026-11-10T09:00:00Z', ...over,
});
const httpError = (status: number, code: string, requestId?: string) => ({
  response: { status, data: { error: { code } }, headers: requestId ? { 'x-request-id': requestId } : {} },
});

function renderView() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <LibraryLossDamage />
    </QueryClientProvider>,
  );
}

async function recordDamage() {
  const form = (await screen.findByRole('heading', { name: 'Record a lost or damaged copy' })).parentElement as HTMLElement;
  fireEvent.mouseDown(within(form).getByRole('combobox', { name: 'Copy' }));
  fireEvent.click(within(screen.getByRole('listbox')).getByRole('option', { name: 'C-001' }));
  fireEvent.click(within(form).getByRole('button', { name: 'Record' }));
  return form;
}

beforeEach(() => {
  online = true;
  [...Object.values(lists), ...Object.values(loss), ...Object.values(reads)].forEach((fn) => fn.mockReset());
  lists.fetchLibraryCopiesPage.mockResolvedValue(page([copyRow]));
  reads.fetchLossRecordsPage.mockResolvedValue(page([]));
});

describe('FR-006 loss and damage states', () => {
  it('FR-006 loading shows a named skeleton', () => {
    lists.fetchLibraryCopiesPage.mockReturnValue(new Promise(() => undefined));
    renderView();
    expect(screen.getAllByRole('status').some((s) => s.textContent?.includes('Loading copies'))).toBe(true);
  });

  it('FR-006 empty session history and an empty server list each say so', async () => {
    renderView();
    expect(await screen.findByText('No loss or damage records on this screen yet')).toBeTruthy();
    expect(await screen.findByText('No loss or damage has been recorded')).toBeTruthy();
  });

  it('FR-006 earlier records show every appended version, newest first, and open review', async () => {
    reads.fetchLossRecordsPage.mockResolvedValue(
      page([
        {
          loss_id: LOSS, copy_id: 'c1', current_version: 2, current_kind: 'lost', review_state: 'pending_review',
          versions: [
            { id: 'v1', version: 1, event: 'recorded', kind: 'damaged', decision: null, note: null, reason: null, supersedes_version: null, created_at: '2026-11-09T09:00:00Z' },
            { id: 'v2', version: 2, event: 'corrected', kind: 'lost', decision: null, note: null, reason: 'Wrong kind', supersedes_version: 1, created_at: '2026-11-10T09:00:00Z' },
          ],
        },
      ]),
    );
    renderView();
    const list = await screen.findByRole('list', { name: 'Earlier loss and damage records' });
    const versions = within(list).getAllByRole('listitem').filter((li) => /^Version/.test(li.textContent ?? ''));
    expect(versions[0]).toHaveTextContent('Version 2: corrected to lost, replacing version 1');
    expect(versions[1]).toHaveTextContent('Version 1: recorded as damaged');
    expect(within(list).getByText('Reason: Wrong kind')).toBeTruthy();
    expect(within(list).getByRole('button', { name: `Review or correct record ${LOSS}` })).toBeTruthy();
  });

  it('FR-006 an earlier-records load error shows the request id', async () => {
    reads.fetchLossRecordsPage.mockRejectedValue(httpError(500, 'INTERNAL_SERVER_ERROR', 'req-5'));
    renderView();
    await waitFor(() =>
      expect(screen.getAllByRole('alert').some((a) => a.textContent?.includes('Request ID: req-5'))).toBe(true),
    );
  });

  it('FR-006 a 403 renders the denied state and hides the forms', async () => {
    lists.fetchLibraryCopiesPage.mockRejectedValue(httpError(403, 'FORBIDDEN'));
    renderView();
    expect(await screen.findByRole('alert')).toHaveTextContent('Access denied');
    expect(screen.queryByRole('heading', { name: 'Record a lost or damaged copy' })).toBeNull();
  });

  it('FR-006 a load error shows the request id', async () => {
    lists.fetchLibraryCopiesPage.mockRejectedValue(httpError(500, 'INTERNAL_SERVER_ERROR', 'req-3'));
    renderView();
    expect(await screen.findByRole('alert')).toHaveTextContent('Request ID: req-3');
  });

  it('FR-006 offline shows the nothing-queued banner and disables recording', async () => {
    online = false;
    renderView();
    const form = (await screen.findByRole('heading', { name: 'Record a lost or damaged copy' })).parentElement as HTMLElement;
    expect(screen.getAllByRole('status').some((s) => /Nothing is saved or queued/.test(s.textContent ?? ''))).toBe(true);
    expect(within(form).getByRole('button', { name: 'Record' })).toBeDisabled();
  });

  it('FR-006 recording sends the custody version and an intent id and shows a pending-review record', async () => {
    loss.recordLibraryLoss.mockResolvedValue(fact());
    renderView();
    await recordDamage();
    const records = await screen.findByRole('list', { name: 'Loss and damage records' });
    expect(within(records).getByText('Waiting for review')).toBeTruthy();
    expect(within(records).getByText('Version 1: recorded as damaged')).toBeTruthy();
    const [input, intentId] = loss.recordLibraryLoss.mock.calls[0];
    expect(input).toMatchObject({ copy_id: 'c1', kind: 'damaged', expected_version: 2 });
    expect(intentId).toMatch(/^[0-9a-f-]{36}$/);
    expect(screen.getByText('Recorded').closest('[role="status"]')).toBeTruthy();
  });

  it('FR-006 a record conflict is announced as an alert', async () => {
    loss.recordLibraryLoss.mockRejectedValue(httpError(409, 'CONFLICT'));
    renderView();
    const form = await recordDamage();
    expect(await within(form.parentElement as HTMLElement).findByRole('alert')).toHaveTextContent(
      'This copy changed or is not available to record.',
    );
  });

  it('FR-006 a correction appends a version and shows the corrected state', async () => {
    loss.recordLibraryLoss.mockResolvedValue(fact());
    loss.correctLibraryLoss.mockResolvedValue(fact({ id: 'f2', version: 2, event: 'corrected', kind: 'lost', supersedes_version: 1, reason: 'Found torn cover was a loss' }));
    renderView();
    await recordDamage();
    fireEvent.click(await screen.findByRole('button', { name: `Review or correct record ${LOSS}` }));
    const correction = screen.getByRole('form', { name: 'Correction' });
    fireEvent.change(within(correction).getByLabelText('Reason for the correction'), { target: { value: 'Found torn cover was a loss' } });
    fireEvent.click(within(correction).getByRole('button', { name: 'Save correction' }));
    await waitFor(() => expect(loss.correctLibraryLoss).toHaveBeenCalledTimes(1));
    expect(loss.correctLibraryLoss.mock.calls[0][1]).toMatchObject({ base_version: 1 });
    const records = screen.getByRole('list', { name: 'Loss and damage records' });
    expect(await within(records).findByText('Corrected')).toBeTruthy();
    expect(within(records).getByText('Version 2: corrected to lost, replacing version 1')).toBeTruthy();
  });

  it('FR-006 a stale correction says a newer version exists', async () => {
    loss.correctLibraryLoss.mockRejectedValue(httpError(409, 'STALE_VERSION'));
    renderView();
    const panel = (await screen.findByRole('heading', { name: 'Review or correct a record' })).parentElement as HTMLElement;
    fireEvent.change(within(panel).getByLabelText('Loss reference'), { target: { value: LOSS } });
    const correction = within(panel).getByRole('form', { name: 'Correction' });
    fireEvent.change(within(correction).getByLabelText('Version you are correcting'), { target: { value: '1' } });
    fireEvent.change(within(correction).getByLabelText('Reason for the correction'), { target: { value: 'x' } });
    fireEvent.click(within(correction).getByRole('button', { name: 'Save correction' }));
    expect(await within(panel).findByRole('alert')).toHaveTextContent('A newer version of this record exists.');
  });

  it('FR-006 a review by the recorder (403) renders the denied state', async () => {
    loss.reviewLibraryLoss.mockRejectedValue(httpError(403, 'FORBIDDEN'));
    renderView();
    const panel = (await screen.findByRole('heading', { name: 'Review or correct a record' })).parentElement as HTMLElement;
    fireEvent.change(within(panel).getByLabelText('Loss reference'), { target: { value: LOSS } });
    fireEvent.click(within(panel).getByRole('button', { name: 'Save review' }));
    expect(await within(panel).findByRole('alert')).toHaveTextContent('Access denied');
  });

  it('FR-006 the view and its denied state have no axe violations', async () => {
    const view = renderView();
    await screen.findByRole('heading', { name: 'Record a lost or damaged copy' });
    expect(await runAxe(view.container)).toHaveNoViolations();
    view.unmount();
    lists.fetchLibraryCopiesPage.mockRejectedValue(httpError(403, 'FORBIDDEN'));
    const denied = renderView();
    await screen.findByRole('alert');
    expect(await runAxe(denied.container)).toHaveNoViolations();
  });
});
