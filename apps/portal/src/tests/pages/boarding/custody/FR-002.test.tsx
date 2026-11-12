/**
 * FR-002 (BP-BOARDING-PLACE-001) — portal slice. Refusals are discriminated by
 * error code, never by HTTP status; a missing capability is the denied state
 * (no role label assigns a bed); a dormitory with no free bed shows the empty
 * state; placement is online only and sends nothing while offline.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import { placementRefusal } from '@/components/boarding/custody/placement-refusals';
import { apiError, ROOM_ID, setOnline } from './custody-test-utils';
import { fillPlacement, renderPlacement, routePlacementReads, submitButton } from './placement-test-harness';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), put: vi.fn() }));
vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: api }));

describe('FR-002 placement refusals and guards', () => {
  beforeEach(() => {
    api.get.mockReset();
    api.post.mockReset();
    setOnline(true);
  });

  it('maps codes, not statuses', () => {
    expect(placementRefusal('BED_TAKEN').kind).toBe('conflict');
    expect(placementRefusal('NOT_ELIGIBLE')).toMatchObject({ kind: 'inline' });
    expect(placementRefusal('BOARDING.PLACEMENT.BED_TAKEN').kind).toBe('conflict');
    expect(placementRefusal('CAPACITY_EXCEEDED').kind).toBe('conflict');
  });

  it('shows "bed taken" for BED_TAKEN even when sent with an unexpected status', async () => {
    routePlacementReads(api);
    api.post.mockRejectedValue(apiError('BED_TAKEN', 400));
    renderPlacement();
    const user = await fillPlacement();
    await user.click(submitButton());
    expect(await screen.findByRole('dialog')).toHaveTextContent('That bed was just taken.');
    expect(screen.queryByTestId('placement-refusal')).not.toBeInTheDocument();
  });

  it('shows "not eligible" for NOT_ELIGIBLE even when sent as a 409', async () => {
    routePlacementReads(api);
    api.post.mockRejectedValue(apiError('NOT_ELIGIBLE', 409));
    renderPlacement();
    const user = await fillPlacement();
    await user.click(submitButton());
    expect(await screen.findByTestId('placement-refusal')).toHaveTextContent(/not eligible/i);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('starts a new intent after a definitive refusal', async () => {
    routePlacementReads(api);
    api.post.mockRejectedValue(apiError('NOT_ELIGIBLE', 400));
    renderPlacement();
    const user = await fillPlacement();
    await user.click(submitButton());
    await screen.findByTestId('placement-refusal');
    await user.click(submitButton());
    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(2));
    expect(api.post.mock.calls[1][1].intent_id).not.toBe(api.post.mock.calls[0][1].intent_id);
  });

  it('renders a missing BOARDING_PLACE capability as denied', async () => {
    routePlacementReads(api);
    api.post.mockRejectedValue(apiError('BOARDING_CAPABILITY_REQUIRED', 403));
    renderPlacement();
    const user = await fillPlacement();
    await user.click(submitButton());
    expect(await screen.findByTestId('custody-denied')).toBeInTheDocument();
  });

  it('shows "No free bed" when every room is full', async () => {
    routePlacementReads(api, {
      rooms: [{ id: ROOM_ID, room_number: 'R1', capacity: 2, _count: { bed_allocations: 2 } }],
    });
    renderPlacement();
    expect(await screen.findByText('No free bed in this dormitory.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Place learner' })).not.toBeInTheDocument();
  });

  it('is online only: offline shows the notice and never posts', async () => {
    routePlacementReads(api);
    setOnline(false);
    renderPlacement();
    expect(await screen.findByTestId('offline-banner')).toHaveTextContent(
      "You're offline. Nothing was saved. Reconnect and try again.",
    );
    await fillPlacement();
    expect(submitButton()).toBeDisabled();
    expect(api.post).not.toHaveBeenCalled();
  });
});
