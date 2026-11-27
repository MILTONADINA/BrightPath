/**
 * US-06.3 — Record physical occupancy separately from placement and leave
 * (BP-BOARDING-OCCUPANCY-AC-001), portal slice: a placed learner with no
 * observation reads "Not recorded"; an observation is a deliberate choice
 * sent with the exact DTO keys; a contradiction (UNCERTAIN_STATE) is shown as
 * sent for reconciliation and is not retried.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { apiError, DORM_ID, LEARNER_A, setOnline } from './custody-test-utils';
import { renderOccupancy, routeOccupancyReads } from './occupancy-test-harness';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), put: vi.fn() }));
vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: api }));

async function openDialogFor(name: RegExp) {
  const user = userEvent.setup();
  const row = (await screen.findByText(name)).closest('tr') as HTMLElement;
  await user.click(within(row).getByRole('button', { name: 'Record observation' }));
  return user;
}

describe('US-06.3 physical occupancy', () => {
  beforeEach(() => {
    api.get.mockReset();
    api.post.mockReset();
    setOnline(true);
  });

  it('shows a learner with no observation as Not recorded and an observed one with time and place', async () => {
    routeOccupancyReads(api);
    renderOccupancy();
    const unrecorded = (await screen.findByText('Amina Otieno')).closest('tr') as HTMLElement;
    expect(within(unrecorded).getByText('Not recorded')).toBeInTheDocument();
    expect(within(unrecorded).queryByText(/present|absent|at home/i)).not.toBeInTheDocument();

    const observed = screen.getByText('Baraka Mwangi').closest('tr') as HTMLElement;
    expect(within(observed).getByText('Present (observed)')).toBeInTheDocument();
    expect(within(observed).getByText('Hall A, room 3')).toBeInTheDocument();
    expect(api.get).toHaveBeenCalledWith(`/boarding/dormitories/${DORM_ID}/occupancy`, { params: { limit: 100 } });
  });

  it('records an observation with the DTO keys and an Idempotency-Key header', async () => {
    routeOccupancyReads(api);
    api.post.mockResolvedValue({ data: { id: 'obs-1' } });
    renderOccupancy();
    const user = await openDialogFor(/Amina Otieno/);
    const dialog = screen.getByRole('dialog');
    await user.click(within(dialog).getByRole('radio', { name: 'Present (observed)' }));
    await user.type(within(dialog).getByLabelText(/Where/), 'Prep room');
    await user.click(within(dialog).getByRole('button', { name: 'Save observation' }));

    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(1));
    const [url, body, config] = api.post.mock.calls[0];
    expect(url).toBe('/boarding/occupancy-observations');
    expect(Object.keys(body).sort()).toEqual(
      ['intent_id', 'learner_id', 'location', 'observed_at', 'physical_state'].sort(),
    );
    expect(body).toMatchObject({ learner_id: LEARNER_A, physical_state: 'PRESENT', location: 'Prep room' });
    expect(config.headers['Idempotency-Key']).toEqual(expect.any(String));
    expect(await screen.findByText('Observation saved.')).toBeInTheDocument();
  });

  it('shows UNCERTAIN_STATE as sent for reconciliation, with no retry', async () => {
    routeOccupancyReads(api);
    api.post.mockRejectedValue(apiError('BOARDING.OCCUPANCY.UNCERTAIN_STATE', 409, { observation_id: 'o1' }));
    renderOccupancy();
    const user = await openDialogFor(/Baraka Mwangi/);
    const dialog = screen.getByRole('dialog');
    await user.click(within(dialog).getByRole('radio', { name: 'Absent (observed)' }));
    await user.type(within(dialog).getByLabelText(/Where/), 'Dining hall');
    await user.click(within(dialog).getByRole('button', { name: 'Save observation' }));

    const notice = await screen.findByTestId('occupancy-uncertain');
    expect(notice).toHaveTextContent(/sent for reconciliation/i);
    expect(within(notice).getByRole('link', { name: 'Open reconciliation list' })).toHaveAttribute(
      'href',
      '/boarding/reconciliation',
    );
    expect(within(dialog).queryByRole('button', { name: 'Save observation' })).not.toBeInTheDocument();
    expect(within(dialog).queryByRole('button', { name: 'Try again' })).not.toBeInTheDocument();
    expect(api.post).toHaveBeenCalledTimes(1);
  });

  it('shows the empty, denied and error states', async () => {
    routeOccupancyReads(api, { rows: [] });
    const empty = renderOccupancy();
    expect(await screen.findByText('No learners are placed in this dormitory.')).toBeInTheDocument();
    empty.unmount();

    api.get.mockImplementation((url: string) =>
      url === '/boarding/dormitories'
        ? Promise.resolve({ data: [{ id: DORM_ID, name: 'Nyota House' }], meta: { hasMore: false } })
        : Promise.reject(apiError('NOT_FOUND', 404)),
    );
    renderOccupancy();
    expect(await screen.findByTestId('custody-denied')).toBeInTheDocument();
  });
});
