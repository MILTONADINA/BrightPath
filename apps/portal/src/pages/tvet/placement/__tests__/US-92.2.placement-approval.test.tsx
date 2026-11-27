/**
 * US-92.2 — Record a conflict-checked, idempotent placement approval
 * (BP-BLUEPRINT-0618-AC-001). Written, not run (owner order 2026-11-10).
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { PLACEMENT_ID, apiError, networkError, placementRecord, renderScreen, routeGet } from './placementTestUtils';

const mockGet = vi.fn();
const mockPost = vi.fn();
vi.mock('@/lib/backend-api', () => ({
  backendApi: {
    get: (...args: unknown[]) => mockGet(...args),
    post: (...args: unknown[]) => mockPost(...args),
  },
}));
vi.mock('@/hooks/useTenantConfig', () => ({ useTenantConfig: () => ({ locale: { timezone: 'UTC' } }) }));

import PlacementDetail from '../PlacementDetail';

type PostCall = [string, Record<string, unknown>, { headers: Record<string, string> }];

async function openAndSubmit(reason = 'Evidence reviewed on site') {
  const user = userEvent.setup();
  await user.click(await screen.findByRole('button', { name: 'Approve placement' }));
  await user.type(screen.getByLabelText(/Reason for approval/), reason);
  await user.click(screen.getByRole('button', { name: 'Record approval' }));
  return user;
}

describe('US-92.2 placement approval', () => {
  beforeEach(() => {
    mockGet.mockReset();
    mockPost.mockReset();
    mockGet.mockImplementation(routeGet({ placement: placementRecord({ placement_version: 4 }) }));
  });

  it('sends exactly intent_id, base_version and reason with an Idempotency-Key equal to the intent', async () => {
    mockPost.mockResolvedValueOnce({ data: { approval: { id: 'a1' }, attachment: placementRecord({ status: 'approved' }) } });
    renderScreen(<PlacementDetail placementId={PLACEMENT_ID} />);
    await openAndSubmit();
    await waitFor(() => expect(mockPost).toHaveBeenCalledTimes(1));
    const [url, body, config] = mockPost.mock.calls[0] as PostCall;
    expect(url).toBe(`/tvet/attachments/${PLACEMENT_ID}/approve`);
    expect(Object.keys(body).sort()).toEqual(['base_version', 'intent_id', 'reason']);
    expect(body.base_version).toBe(4);
    expect(body.reason).toBe('Evidence reviewed on site');
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
  });

  it('cannot submit without a reason', async () => {
    const user = userEvent.setup();
    renderScreen(<PlacementDetail placementId={PLACEMENT_ID} />);
    await user.click(await screen.findByRole('button', { name: 'Approve placement' }));
    expect(screen.getByRole('button', { name: 'Record approval' })).toBeDisabled();
  });

  it('a stale base version is refused with WORKFLOW.VERSION.STALE and offers reload', async () => {
    mockPost.mockRejectedValueOnce(apiError(409, 'WORKFLOW.VERSION.STALE', { currentVersion: 5 }));
    renderScreen(<PlacementDetail placementId={PLACEMENT_ID} />);
    const user = await openAndSubmit();
    expect(await screen.findByText('This placement changed')).toBeInTheDocument();
    const callsBefore = mockGet.mock.calls.length;
    await user.click(screen.getByRole('button', { name: 'Reload' }));
    await waitFor(() => expect(mockGet.mock.calls.length).toBeGreaterThan(callsBefore));
  });

  it('a proposer or conflicted approver is refused with PLACEMENT.ACTOR.CONFLICTED', async () => {
    mockPost.mockRejectedValueOnce(apiError(403, 'PLACEMENT.ACTOR.CONFLICTED'));
    renderScreen(<PlacementDetail placementId={PLACEMENT_ID} />);
    await openAndSubmit();
    expect(await screen.findByText('Conflict of interest')).toBeInTheDocument();
    expect(screen.getByText(/Another authorized approver must decide/)).toBeInTheDocument();
  });

  it('an indeterminate failure retries with the SAME intent so the server replays one decision', async () => {
    mockPost
      .mockRejectedValueOnce(networkError())
      .mockResolvedValueOnce({ data: { approval: { id: 'a1' }, attachment: placementRecord({ status: 'approved' }) } });
    renderScreen(<PlacementDetail placementId={PLACEMENT_ID} />);
    const user = await openAndSubmit();
    await user.click(await screen.findByRole('button', { name: 'Try again' }));
    await waitFor(() => expect(mockPost).toHaveBeenCalledTimes(2));
    const first = (mockPost.mock.calls[0] as PostCall)[1];
    const second = (mockPost.mock.calls[1] as PostCall)[1];
    expect(second.intent_id).toBe(first.intent_id);
    expect((mockPost.mock.calls[1] as PostCall)[2].headers['Idempotency-Key']).toBe(first.intent_id);
  });

  it('a definitive refusal renews the intent for the next attempt', async () => {
    mockPost
      .mockRejectedValueOnce(apiError(409, 'WORKFLOW.VERSION.STALE'))
      .mockResolvedValueOnce({ data: { approval: { id: 'a1' }, attachment: placementRecord({ status: 'approved' }) } });
    renderScreen(<PlacementDetail placementId={PLACEMENT_ID} />);
    await openAndSubmit();
    await screen.findByText('This placement changed');
    await openAndSubmit('Second look');
    await waitFor(() => expect(mockPost).toHaveBeenCalledTimes(2));
    expect((mockPost.mock.calls[1] as PostCall)[1].intent_id).not.toBe((mockPost.mock.calls[0] as PostCall)[1].intent_id);
  });
});
