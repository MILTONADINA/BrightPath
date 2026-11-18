/**
 * US-92.3 — Begin a placement only after revalidating authority
 * (BP-BLUEPRINT-0619-AC-001). Written, not run (owner order 2026-11-10).
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { PLACEMENT_ID, apiError, placementRecord, renderScreen, routeGet } from './placementTestUtils';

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

describe('US-92.3 placement start', () => {
  beforeEach(() => {
    mockGet.mockReset();
    mockPost.mockReset();
    mockGet.mockImplementation(routeGet({ placement: placementRecord({ status: 'approved', placement_version: 2 }) }));
  });

  it('sends only intent_id (StartAttachmentDto) with a matching Idempotency-Key', async () => {
    mockPost.mockResolvedValueOnce({ data: { id: 'st1', obligations_version: 1 } });
    const user = userEvent.setup();
    renderScreen(<PlacementDetail placementId={PLACEMENT_ID} />);
    await user.click(await screen.findByRole('button', { name: 'Start placement' }));
    await waitFor(() => expect(mockPost).toHaveBeenCalledTimes(1));
    const [url, body, config] = mockPost.mock.calls[0] as PostCall;
    expect(url).toBe(`/tvet/attachments/${PLACEMENT_ID}/start`);
    expect(Object.keys(body)).toEqual(['intent_id']);
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
  });

  it('a start refused after revoked site authority shows under review and the gaps', async () => {
    const gaps = [{ subject_kind: 'site', evidence_class: 'health_and_safety', reason: 'expired', owner_user_id: null, owner_role: null }];
    mockPost.mockRejectedValueOnce(apiError(409, 'PLACEMENT.EVIDENCE.MISSING', { gaps }));
    const user = userEvent.setup();
    renderScreen(<PlacementDetail placementId={PLACEMENT_ID} />);
    await user.click(await screen.findByRole('button', { name: 'Start placement' }));
    expect(await screen.findByText('Under review')).toBeInTheDocument();
    expect(screen.getByText(/so it was not started/)).toBeInTheDocument();
    expect(within(screen.getByTestId('evidence-row-site.health_and_safety')).getByText('Expired')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /start/i })).toBeDisabled();
  });

  it('accepts the spec label PLACEMENT.AUTHORITY.REVOKED as under review', async () => {
    mockPost.mockRejectedValueOnce(apiError(409, 'PLACEMENT.AUTHORITY.REVOKED'));
    const user = userEvent.setup();
    renderScreen(<PlacementDetail placementId={PLACEMENT_ID} />);
    await user.click(await screen.findByRole('button', { name: 'Start placement' }));
    expect(await screen.findByText('Under review')).toBeInTheDocument();
  });

  it('a placement already marked under review shows the review banner and offers revalidation', async () => {
    mockGet.mockImplementation(routeGet({ placement: placementRecord({ status: 'approved', under_review: true }) }));
    renderScreen(<PlacementDetail placementId={PLACEMENT_ID} />);
    expect(await screen.findByText(/stays under review until current authority is revalidated/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Revalidate and start' })).toBeEnabled();
  });

  it('an unconfigured plan refuses the start with a plain reason', async () => {
    mockPost.mockRejectedValueOnce(apiError(409, 'PLACEMENT.PLAN.UNCONFIGURED'));
    const user = userEvent.setup();
    renderScreen(<PlacementDetail placementId={PLACEMENT_ID} />);
    await user.click(await screen.findByRole('button', { name: 'Start placement' }));
    expect(await screen.findByText(/no published duration, attendance or evidence obligations/)).toBeInTheDocument();
  });

  it('a pending placement cannot start and says why', async () => {
    mockGet.mockImplementation(routeGet({ placement: placementRecord({ status: 'pending' }) }));
    renderScreen(<PlacementDetail placementId={PLACEMENT_ID} />);
    expect(await screen.findByRole('button', { name: 'Start placement' })).toBeDisabled();
    expect(screen.getByText('The placement must be approved before it can start.')).toBeVisible();
    expect(mockPost).not.toHaveBeenCalled();
  });
});
