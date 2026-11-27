/**
 * FR-008 (BP-BOARDING-RETURN-001) — unresolved discrepancies stay visible and
 * are resolved by appending a resolution with a reason; observations are
 * never deleted, and only the server's closed resolution set is offered.
 */

import { beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import ReconciliationPage from '@/pages/boarding/ReconciliationPage';
import { apiError, ok, page, postCall, renderWithClient } from './transition-test-utils';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: api }));
vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => true }));

const ITEM = {
  id: '55555555-5555-4555-8555-555555555555',
  kind: 'TRANSITION_OUT_OF_ORDER',
  version: 3,
  learner_label: 'Kwame Asante',
  created_at: '2026-03-27T19:00:00.000Z',
  observations: [
    { label: 'Departure recorded', value: 'Departed', observed_at: '2026-03-27T18:00:00.000Z', observed_by: 'u1' },
    { label: 'Return recorded', value: 'Arrived', observed_at: '2026-03-27T17:00:00.000Z', observed_by: 'u2' },
  ],
  resolution_options: ['CONFIRMED_RETURNED', 'REFERRED_TO_PROCEDURE'],
};

let items: unknown[] = [ITEM];

beforeEach(() => {
  vi.clearAllMocks();
  items = [ITEM];
  api.get.mockImplementation((path: string) =>
    path === '/boarding/reconciliation-items'
      ? Promise.resolve(page(items))
      : Promise.reject(apiError(404, 'NOT_FOUND')),
  );
});

describe('BPA-BOARDING D4 FR-008', () => {
  it('BP-BOARDING-RETURN-AC-001: an empty list says "Nothing to reconcile"', async () => {
    items = [];
    renderWithClient(<ReconciliationPage />);
    expect(await screen.findByText('Nothing to reconcile')).toBeInTheDocument();
  });

  it('BP-BOARDING-RETURN-AC-001: each item shows both observations and only the server-listed resolutions', async () => {
    renderWithClient(<ReconciliationPage />);
    const observations = await screen.findByTestId('observations');
    expect(within(observations).getByText('Departure recorded')).toBeInTheDocument();
    expect(within(observations).getByText('Return recorded')).toBeInTheDocument();
    expect(screen.getAllByRole('radio')).toHaveLength(2);
    expect(screen.getByRole('radio', { name: 'Confirmed returned' })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Referred to procedure' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /delete/i })).not.toBeInTheDocument();
  });

  it('BP-BOARDING-RETURN-AC-001: resolving sends resolution, reason, base_version and intent_id', async () => {
    api.post.mockImplementation(() => {
      items = [];
      return Promise.resolve(ok({ id: 'res-1' }));
    });
    const user = userEvent.setup();
    renderWithClient(<ReconciliationPage />);
    await user.click(await screen.findByRole('radio', { name: 'Confirmed returned' }));
    await user.type(screen.getByLabelText(/^Reason/), 'Gate log shows arrival before the late departure entry');
    await user.click(screen.getByRole('button', { name: 'Record resolution' }));

    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(1));
    const call = postCall(api.post, 0);
    expect(call.path).toBe(`/boarding/reconciliation-items/${ITEM.id}/resolve`);
    expect(call.body).toEqual({
      resolution: 'CONFIRMED_RETURNED',
      reason: 'Gate log shows arrival before the late departure entry',
      base_version: 3,
      intent_id: expect.any(String),
    });
    expect(call.key).toEqual(expect.any(String));
    expect(await screen.findByTestId('resolution-confirmed')).toHaveTextContent('Both observations are kept.');
  });

  it('BP-BOARDING-RETURN-AC-001: STALE_VERSION reloads the item for a fresh review', async () => {
    api.post.mockRejectedValue(apiError(409, 'STALE_VERSION'));
    const user = userEvent.setup();
    renderWithClient(<ReconciliationPage />);
    await user.click(await screen.findByRole('radio', { name: 'Confirmed returned' }));
    await user.type(screen.getByLabelText(/^Reason/), 'Checked');
    const listReads = api.get.mock.calls.length;
    items = [{ ...ITEM, version: 4 }];
    await user.click(screen.getByRole('button', { name: 'Record resolution' }));
    expect(await screen.findByText('This changed since you opened it. Reload and review it again.')).toBeInTheDocument();
    await waitFor(() => expect(api.get.mock.calls.length).toBeGreaterThan(listReads));

    api.post.mockResolvedValue(ok({ id: 'res-2' }));
    await user.click(screen.getByRole('button', { name: 'Record resolution' }));
    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(2));
    expect(postCall(api.post, 1).body.base_version).toBe(4);
    expect(postCall(api.post, 1).body.intent_id).not.toBe(postCall(api.post, 0).body.intent_id);
  });

  it('BP-BOARDING-RETURN-AC-001: an item without server resolutions cannot be resolved here', async () => {
    items = [{ ...ITEM, resolution_options: [] }];
    renderWithClient(<ReconciliationPage />);
    expect(await screen.findByTestId('no-resolution-options')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Record resolution' })).not.toBeInTheDocument();
  });
});
