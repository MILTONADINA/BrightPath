/**
 * US-16.6 — Coordinate exit duties and protect wages (portal projection of
 * BP-EMPLOYMENT-EXIT-CUSTODY-AC-001 and BP-EMPLOYMENT-WAGE-RIGHTS-AC-001).
 * Each work item has its own status and retry; an interrupted completion is
 * visible and resumes with the same idempotency key; no item holds wages.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { apiError, networkError, renderAt, setOnline } from './employmentTestUtils';

const { get, post } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: { get, post } }));

import ExitChecklistPage from '../ExitChecklistPage';

const ITEMS = [
  { id: 'item-a', item_kind: 'asset_return', status: 'open' },
  { id: 'item-b', item_kind: 'payslip_access', status: 'done' },
  { id: 'item-c', item_kind: 'disputed_debt', status: 'open' },
];

const renderExit = () =>
  renderAt(<ExitChecklistPage />, {
    path: '/employment/staff/:staffId/exits/:transitionId',
    route: '/employment/staff/staff-1/exits/exit-1',
  });

describe('US-16.6 exit checklist', () => {
  beforeEach(() => {
    get.mockReset();
    post.mockReset();
    sessionStorage.clear();
    setOnline(true);
    get.mockResolvedValue({ data: { items: ITEMS } });
  });

  it('lists each work item separately with a text status and states that nothing holds wages', async () => {
    renderExit();
    expect(await screen.findByText(/return of school property/i)).toBeInTheDocument();
    expect(screen.getByText(/disputed amount \(recorded only; never holds pay\)/i)).toBeInTheDocument();
    expect(screen.getByText(/never holds wages/i)).toBeInTheDocument();
    expect(screen.getByText(/2 of 3 work items still open/i)).toBeInTheDocument();
    expect(get).toHaveBeenCalledWith('/staff/staff-1/employment-transitions/exit-1/custody-items', { params: { limit: 50, offset: 0 } });
    within(screen.getByTestId('exit-item-item-b')).getByText(/done/i);
  });

  it('shows an interrupted item and resumes it with the same key, without touching other items', async () => {
    post.mockRejectedValueOnce(networkError()).mockResolvedValueOnce({ data: { id: 'item-a', status: 'done' } });
    const user = userEvent.setup();
    renderExit();
    const row = await screen.findByTestId('exit-item-item-a');
    await user.click(within(row).getByRole('button', { name: /mark done/i }));
    expect(await within(row).findByText(/interrupted before we heard back/i)).toBeInTheDocument();
    expect(within(row).getByTestId('status-chip')).toHaveAccessibleName(/interrupted/i);
    expect(within(screen.getByTestId('exit-item-item-c')).getByRole('button', { name: /mark done/i })).toBeEnabled();

    await user.click(within(row).getByRole('button', { name: /resume/i }));
    expect(await within(row).findByText(/done/i)).toBeInTheDocument();
    const firstKey = post.mock.calls[0][2].headers['Idempotency-Key'];
    expect(post.mock.calls[1][2].headers['Idempotency-Key']).toBe(firstKey);
    expect(post.mock.calls[0][0]).toBe('/staff/employment-exit-items/item-a/completion');
    expect(sessionStorage.length).toBe(0);
  });

  it('a definite refusal is not an interruption and offers a plain retry', async () => {
    post.mockRejectedValueOnce(apiError(409, 'CONFLICT'));
    const user = userEvent.setup();
    renderExit();
    const row = await screen.findByTestId('exit-item-item-c');
    await user.click(within(row).getByRole('button', { name: /mark done/i }));
    expect(await within(row).findByRole('alert')).toHaveTextContent(/something changed/i);
    expect(within(row).getByRole('button', { name: /try again/i })).toBeInTheDocument();
    expect(within(row).queryByText(/interrupted/i)).not.toBeInTheDocument();
  });

  it('shows the denied state when the exit is not visible to the caller', async () => {
    get.mockRejectedValue(apiError(403, 'AUTH.FORBIDDEN'));
    renderExit();
    expect(await screen.findByTestId('denied-state')).toBeInTheDocument();
  });

  it('shows the empty state when the exit has no work items', async () => {
    get.mockResolvedValue({ data: { items: [] } });
    renderExit();
    expect(await screen.findAllByText(/no work items yet/i)).not.toHaveLength(0);
  });
});
