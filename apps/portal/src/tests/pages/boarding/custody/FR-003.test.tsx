/**
 * FR-003 (BP-BOARDING-OCCUPANCY-001) — portal slice. A placement row alone
 * never shows presence or a location; an observation has no default state;
 * a same-intent retry after a lost answer carries the identical payload
 * (observed_at frozen) so the server collapses it; names that cannot be read
 * fall back to a reference instead of a guess.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { LEARNER_A, networkError, setOnline } from './custody-test-utils';
import { renderOccupancy, routeOccupancyReads } from './occupancy-test-harness';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), put: vi.fn() }));
vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: api }));

describe('FR-003 occupancy separate from placement', () => {
  beforeEach(() => {
    api.get.mockReset();
    api.post.mockReset();
    setOnline(true);
  });

  it('never shows a location or presence for a learner who is only placed', async () => {
    routeOccupancyReads(api, {
      rows: [
        { bed_allocation_id: 'ba-1', learner_id: LEARNER_A, physical_state: 'NOT_RECORDED', location: 'Room 4', observed_at: null, observed_by: null },
      ],
    });
    renderOccupancy();
    const row = (await screen.findByText('Amina Otieno')).closest('tr') as HTMLElement;
    expect(within(row).getByText('Not recorded')).toBeInTheDocument();
    expect(within(row).queryByText('Room 4')).not.toBeInTheDocument();
  });

  it('has no default observed state: save stays disabled until one is chosen', async () => {
    routeOccupancyReads(api);
    renderOccupancy();
    const user = userEvent.setup();
    const row = (await screen.findByText('Amina Otieno')).closest('tr') as HTMLElement;
    await user.click(within(row).getByRole('button', { name: 'Record observation' }));
    const dialog = screen.getByRole('dialog');
    for (const radio of within(dialog).getAllByRole('radio')) expect(radio).not.toBeChecked();
    await user.type(within(dialog).getByLabelText(/Where/), 'Prep room');
    expect(within(dialog).getByRole('button', { name: 'Save observation' })).toBeDisabled();
  });

  it('retries a lost answer with the same intent, key and observed_at', async () => {
    routeOccupancyReads(api);
    api.post.mockRejectedValueOnce(networkError()).mockResolvedValueOnce({ data: { id: 'obs-1' } });
    renderOccupancy();
    const user = userEvent.setup();
    const row = (await screen.findByText('Amina Otieno')).closest('tr') as HTMLElement;
    await user.click(within(row).getByRole('button', { name: 'Record observation' }));
    const dialog = screen.getByRole('dialog');
    await user.click(within(dialog).getByRole('radio', { name: 'Present (observed)' }));
    await user.type(within(dialog).getByLabelText(/Where/), 'Prep room');
    await user.click(within(dialog).getByRole('button', { name: 'Save observation' }));

    expect(await within(dialog).findByTestId('not-confirmed')).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Try again' }));
    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(2));
    const [first, second] = api.post.mock.calls;
    expect(second[1]).toEqual(first[1]);
    expect(second[2].headers['Idempotency-Key']).toBe(first[2].headers['Idempotency-Key']);
  });

  it('falls back to a short reference when names cannot be read', async () => {
    routeOccupancyReads(api, { names: false });
    renderOccupancy();
    expect(await screen.findByText('Learner AAAAAAAA')).toBeInTheDocument();
  });

  it('is online only: recording is disabled offline', async () => {
    routeOccupancyReads(api);
    setOnline(false);
    renderOccupancy();
    expect(await screen.findByTestId('offline-banner')).toBeInTheDocument();
    const row = (await screen.findByText('Amina Otieno')).closest('tr') as HTMLElement;
    expect(within(row).getByRole('button', { name: 'Record observation' })).toBeDisabled();
  });
});
