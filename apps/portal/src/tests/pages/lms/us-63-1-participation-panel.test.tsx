import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

/**
 * US-63.1 (feature 63, Screen Requirements "Participation panel (teacher)"):
 * a table of indicators with a keyboard-reachable "How is this calculated?"
 * popover (definition, version, window, sources), a completeness chip in text
 * (Complete / Partial / No data, NO_DATA never shown as 0), a "Contest" action
 * with a reason and an intent_id, loading, empty, error, denied and offline
 * states, and no rank, quality or percentile column.
 */
const mockGet = vi.hoisted(() => vi.fn());
const mockPost = vi.hoisted(() => vi.fn());
const online = vi.hoisted(() => ({ value: true }));

vi.mock('@/lib/api/backendApi', () => ({ backendApi: { get: mockGet, post: mockPost } }));
vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => online.value }));

import { ParticipationPanel } from '@/pages/lms/ParticipationPanel';

const CLASS_ID = '20000000-0000-4000-8000-000000000001';
const DEFINITION_ID = '30000000-0000-4000-8000-000000000001';

const row = (overrides: Record<string, unknown> = {}) => ({
  valueId: 'v1',
  studentId: 'learner-a',
  definitionId: DEFINITION_ID,
  version: 2,
  value: 120,
  status: 'COMPLETE',
  windowStart: '2026-11-01T00:00:00.000Z',
  windowEnd: '2026-11-07T23:59:59.000Z',
  completeness: { present: ['forum', 'assignments'], missing: [], stale: [] },
  ...overrides,
});

function renderPanel() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return render(<ParticipationPanel />, { wrapper });
}

function chooseWindow() {
  fireEvent.change(screen.getByLabelText(/Class section ID/), { target: { value: CLASS_ID } });
  fireEvent.change(screen.getByLabelText(/Indicator definition ID/), { target: { value: DEFINITION_ID } });
  fireEvent.change(screen.getByLabelText(/^From/), { target: { value: '2026-11-01' } });
  fireEvent.change(screen.getByLabelText(/^To/), { target: { value: '2026-11-07' } });
  fireEvent.click(screen.getByRole('button', { name: 'Show indicators' }));
}

describe('US-63.1 participation panel', () => {
  beforeEach(() => {
    mockGet.mockReset();
    mockPost.mockReset();
    online.value = true;
  });

  it('US-63.1 reads the class window and shows values with text completeness chips', async () => {
    mockGet.mockResolvedValueOnce({
      data: {
        rows: [
          row(),
          row({ valueId: 'v2', studentId: 'learner-b', value: 3, status: 'PARTIAL', completeness: { present: ['assignments'], missing: ['forum'], stale: [] } }),
          row({ valueId: 'v3', studentId: 'learner-c', value: null, status: 'NO_DATA', completeness: { present: [], missing: ['forum', 'assignments'], stale: [] } }),
        ],
        nextCursor: null,
      },
    });
    renderPanel();
    chooseWindow();
    const table = await screen.findByRole('table', { name: 'Participation indicators' });
    expect(mockGet).toHaveBeenCalledWith('/analytics/participation/indicators', {
      params: {
        classId: CLASS_ID,
        definitionId: DEFINITION_ID,
        from: '2026-11-01T00:00:00.000Z',
        to: '2026-11-07T23:59:59.000Z',
        limit: 50,
      },
    });
    expect(within(table).getByText('Complete')).toBeInTheDocument();
    expect(within(table).getByText('Partial')).toBeInTheDocument();
    const noDataRow = within(table).getByText('learner-c').closest('tr') as HTMLElement;
    expect(within(noDataRow).getAllByText('No data')).toHaveLength(2);
    expect(within(noDataRow).queryByText('0')).toBeNull();
  });

  it('US-63.1 has no rank, quality or percentile column', async () => {
    mockGet.mockResolvedValueOnce({ data: { rows: [row()], nextCursor: null } });
    renderPanel();
    chooseWindow();
    const table = await screen.findByRole('table', { name: 'Participation indicators' });
    const headers = within(table).getAllByRole('columnheader').map((h) => h.textContent ?? '');
    expect(headers.join(' ')).not.toMatch(/rank|quality|percentile|score/i);
  });

  it('US-63.1 the calculation popover is keyboard reachable and names definition, version, window and sources', async () => {
    mockGet.mockResolvedValueOnce({
      data: { rows: [row({ completeness: { present: ['assignments'], missing: ['forum'], stale: ['quiz'] } })], nextCursor: null },
    });
    renderPanel();
    chooseWindow();
    const trigger = await screen.findByRole('button', { name: 'How is this calculated?' });
    trigger.focus();
    expect(trigger).toHaveFocus();
    fireEvent.click(trigger);
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText(new RegExp(`${DEFINITION_ID} \\(version 2\\)`))).toBeInTheDocument();
    expect(within(dialog).getByText(/^Window:/)).toBeInTheDocument();
    expect(within(dialog).getByText('Sources used: assignments')).toBeInTheDocument();
    expect(within(dialog).getByText('Sources missing: forum')).toBeInTheDocument();
    expect(within(dialog).getByText('Sources out of date: quiz')).toBeInTheDocument();
    fireEvent.keyDown(dialog, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('US-63.1 a contest posts { intent_id, reason } to the spec path with the same Idempotency-Key', async () => {
    mockGet.mockResolvedValue({ data: { rows: [row()], nextCursor: null } });
    mockPost.mockResolvedValueOnce({ data: { contestId: 'c1' } });
    renderPanel();
    chooseWindow();
    fireEvent.click(await screen.findByRole('button', { name: 'Contest' }));
    fireEvent.change(screen.getByLabelText(/Reason/), { target: { value: 'Forum was offline that week' } });
    fireEvent.click(screen.getByRole('button', { name: 'Send contest' }));
    await screen.findByText('Contest recorded. It is waiting for review.');
    expect(mockPost).toHaveBeenCalledTimes(1);
    const [url, body, config] = mockPost.mock.calls[0];
    expect(url).toBe('/analytics/participation/indicators/v1/contests');
    expect(body).toEqual({ intent_id: expect.stringMatching(/^[0-9a-f-]{36}$/), reason: 'Forum was offline that week' });
    expect(config).toEqual({ headers: { 'Idempotency-Key': body.intent_id } });
  });

  it('US-63.1 shows a loading skeleton, then the empty state text', async () => {
    let resolve: (value: unknown) => void = () => {};
    mockGet.mockReturnValueOnce(new Promise((r) => { resolve = r; }));
    renderPanel();
    chooseWindow();
    expect(await screen.findByLabelText('Loading participation indicators')).toBeInTheDocument();
    resolve({ data: { rows: [], nextCursor: null } });
    expect(await screen.findByText('No participation data for this window')).toBeInTheDocument();
  });

  it('US-63.1 shows the denied state for 403 CAPABILITY.NOT_GRANTED', async () => {
    mockGet.mockRejectedValueOnce({ response: { status: 403, data: { code: 'CAPABILITY.NOT_GRANTED' } } });
    renderPanel();
    chooseWindow();
    expect(await screen.findByText('You do not have access to participation indicators for this class.')).toBeInTheDocument();
  });

  it('US-63.1 shows an error alert with retry for other failures', async () => {
    mockGet.mockRejectedValueOnce({ response: { status: 500, data: {} } });
    renderPanel();
    chooseWindow();
    expect(await screen.findByText('Participation indicators could not be loaded. Please try again.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument();
  });

  it('US-63.1 is online-only: offline shows a message and reads nothing', () => {
    online.value = false;
    renderPanel();
    expect(screen.getByText('Participation indicators are online-only. Reconnect to see or contest them.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Show indicators' })).toBeDisabled();
    expect(mockGet).not.toHaveBeenCalled();
  });
});
