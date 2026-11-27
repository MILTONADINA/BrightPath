/**
 * US-06.2 — Place a learner in accommodation (BP-BOARDING-PLACE-AC-001),
 * portal slice: capacity is shown per room, a full room cannot be chosen, the
 * placement sends exactly the PlaceLearnerDto keys with one intent per attempt
 * (reused on a retry after a lost answer), a taken bed opens the conflict
 * dialog, and the history list persists.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import { apiError, DORM_ID, LEARNER_A, networkError, ROOM_ID, setOnline } from './custody-test-utils';
import { fillPlacement, renderPlacement, routePlacementReads, submitButton } from './placement-test-harness';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), put: vi.fn() }));
vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: api }));

describe('US-06.2 placement', () => {
  beforeEach(() => {
    api.get.mockReset();
    api.post.mockReset();
    setOnline(true);
  });

  it('shows capacity per room and does not offer a full room', async () => {
    routePlacementReads(api);
    renderPlacement();
    expect(await screen.findByText(/2 of 4 beds placed/)).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: /R2/ })).toBeDisabled();
    expect(screen.getByText('Full')).toBeInTheDocument();
    expect(screen.getByText(/Eligibility is checked/)).toBeInTheDocument();
  });

  it('sends exactly the DTO keys with intent_id and an Idempotency-Key header', async () => {
    routePlacementReads(api);
    api.post.mockResolvedValue({ data: { id: 'placement-1' } });
    renderPlacement();
    const user = await fillPlacement();
    await user.click(submitButton());

    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(1));
    const [url, body, config] = api.post.mock.calls[0];
    expect(url).toBe('/boarding/placements');
    expect(Object.keys(body).sort()).toEqual(
      ['bed_number', 'intent_id', 'learner_id', 'reason', 'room_id', 'start_date'].sort(),
    );
    expect(body).toMatchObject({ learner_id: LEARNER_A, room_id: ROOM_ID, bed_number: 'B3' });
    expect(config.headers['Idempotency-Key']).toEqual(expect.any(String));
    expect(await screen.findByText('Placement recorded.')).toBeInTheDocument();
  });

  it('reuses the same intent and key when retrying after a lost answer', async () => {
    routePlacementReads(api);
    api.post.mockRejectedValueOnce(networkError()).mockResolvedValueOnce({ data: { id: 'p1' } });
    renderPlacement();
    const user = await fillPlacement();
    await user.click(submitButton());

    expect(await screen.findByTestId('not-confirmed')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Try again' }));
    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(2));
    const [first, second] = api.post.mock.calls;
    expect(second[1].intent_id).toBe(first[1].intent_id);
    expect(second[2].headers['Idempotency-Key']).toBe(first[2].headers['Idempotency-Key']);
  });

  it('opens the conflict dialog when the bed was just taken', async () => {
    routePlacementReads(api);
    api.post.mockRejectedValue(apiError('BED_TAKEN', 409));
    renderPlacement();
    const user = await fillPlacement();
    await user.click(submitButton());

    const dialog = await screen.findByRole('dialog');
    expect(dialog).toHaveTextContent('That bed was just taken. Choose another bed.');
    await user.click(screen.getByRole('button', { name: 'Choose another bed' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('lists prior placements, including ended ones', async () => {
    routePlacementReads(api, {
      history: [
        { id: 'h1', learner_id: LEARNER_A, room_id: ROOM_ID, bed_number: 'B1', start_date: '2026-01-10', end_date: '2026-04-01', status: 'ENDED', physical_state: 'NOT_RECORDED' },
        { id: 'h2', learner_id: LEARNER_A, room_id: ROOM_ID, bed_number: 'B3', start_date: '2026-05-02', end_date: null, status: 'ACTIVE', physical_state: 'NOT_RECORDED' },
        { id: 'h3', learner_id: LEARNER_A, room_id: ROOM_ID, bed_number: 'B4', start_date: '2026-05-02', end_date: null, status: 'UNKNOWN', physical_state: 'NOT_RECORDED' },
      ],
    });
    renderPlacement();
    expect(await screen.findByText('Placement history')).toBeInTheDocument();
    expect(await screen.findByText('Ended')).toBeInTheDocument();
    expect(screen.getByText('Current')).toBeInTheDocument();
    // An unknown status is never shown as current or ended.
    const unknownRow = screen.getByText('B4').closest('tr') as HTMLElement;
    expect(unknownRow).toHaveTextContent('Not recorded');
    expect(api.get).toHaveBeenCalledWith('/boarding/placements', {
      params: { limit: 100, dormitory_id: DORM_ID },
    });
  });
});
