/**
 * US-92.1 — Approve sites and plans only against current evidence
 * (BP-BLUEPRINT-0617-AC-001). Written, not run (owner order 2026-11-10).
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

const GAPS = [
  { subject_kind: 'site', evidence_class: 'insurance', reason: 'expired', owner_user_id: null, owner_role: 'Site liaison' },
  { subject_kind: 'site', evidence_class: 'safeguarding', reason: 'missing', owner_user_id: null, owner_role: null },
  { subject_kind: 'plan', evidence_class: 'complaints_and_emergency_contacts', reason: 'missing', owner_user_id: null, owner_role: null },
];

async function attemptApproval() {
  const user = userEvent.setup();
  await user.click(await screen.findByRole('button', { name: 'Approve placement' }));
  await user.type(screen.getByLabelText(/Reason for approval/), 'Site visit done');
  await user.click(screen.getByRole('button', { name: 'Record approval' }));
  return user;
}

describe('US-92.1 placement evidence checklist', () => {
  beforeEach(() => {
    mockGet.mockReset();
    mockPost.mockReset();
    mockGet.mockImplementation(routeGet({ placement: placementRecord() }));
  });

  it('renders the checklist as a real table with the required column headers', async () => {
    renderScreen(<PlacementDetail placementId={PLACEMENT_ID} />);
    const table = await screen.findByRole('table', { name: /Site and plan evidence/ });
    for (const header of ['Evidence class', 'Applies to', 'Issuer / owner', 'Validity end', 'Status', 'Fix action']) {
      expect(within(table).getByRole('columnheader', { name: header })).toBeInTheDocument();
    }
    // 9 classes x (site, plan); nothing is claimed before a check.
    expect(within(table).getAllByText('Not checked')).toHaveLength(18);
  });

  it('a refused approval lists each missing or expired class with its owner and blocks approve and start', async () => {
    mockPost.mockRejectedValueOnce(apiError(409, 'PLACEMENT.EVIDENCE.MISSING', { gaps: GAPS }));
    renderScreen(<PlacementDetail placementId={PLACEMENT_ID} />);
    await attemptApproval();

    const insurance = await screen.findByTestId('evidence-row-site.insurance');
    expect(within(insurance).getByText('Expired')).toBeInTheDocument();
    expect(within(insurance).getByText('Site liaison')).toBeInTheDocument();
    expect(within(screen.getByTestId('evidence-row-site.safeguarding')).getByText('Missing')).toBeInTheDocument();
    expect(within(screen.getByTestId('evidence-row-plan.complaints_and_emergency_contacts')).getByText('Missing')).toBeInTheDocument();
    // A class absent from a full gap list is current.
    expect(within(screen.getByTestId('evidence-row-site.lawful_work_status')).getByText('Current')).toBeInTheDocument();

    const approve = screen.getByRole('button', { name: 'Approve placement' });
    expect(approve).toBeDisabled();
    expect(screen.getByText(/3 evidence items are missing or expired/, { selector: '#placement-approve-reason' })).toBeVisible();
    const start = screen.getByRole('button', { name: 'Start placement' });
    expect(start).toBeDisabled();
    expect(screen.getByText('The placement must be approved before it can start.')).toBeVisible();
  });

  it('accepts the registry alias PLACEMENT.EVIDENCE.GAP the same way', async () => {
    mockPost.mockRejectedValueOnce(apiError(409, 'PLACEMENT.EVIDENCE.GAP', { gaps: GAPS.slice(0, 1) }));
    renderScreen(<PlacementDetail placementId={PLACEMENT_ID} />);
    await attemptApproval();
    expect(await screen.findByText(/1 evidence item is missing or expired/, { selector: '#placement-approve-reason' })).toBeVisible();
  });

  it('never hides approve or start; each disabled control states its reason', async () => {
    mockGet.mockImplementation(routeGet({ placement: placementRecord({ status: 'ongoing', placement_version: 3 }) }));
    renderScreen(<PlacementDetail placementId={PLACEMENT_ID} />);
    expect(await screen.findByRole('button', { name: 'Approve placement' })).toBeDisabled();
    expect(screen.getByText(/Only a proposed placement can be approved/)).toBeVisible();
    expect(screen.getByRole('button', { name: 'Start placement' })).toBeDisabled();
    expect(screen.getByText(/Only an approved placement can start/)).toBeVisible();
  });

  it('Check again clears the last refusal so approval can be re-attempted', async () => {
    mockPost.mockRejectedValueOnce(apiError(409, 'PLACEMENT.EVIDENCE.MISSING', { gaps: GAPS }));
    renderScreen(<PlacementDetail placementId={PLACEMENT_ID} />);
    const user = await attemptApproval();
    await user.click(await screen.findByRole('button', { name: 'Check again' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Approve placement' })).toBeEnabled());
  });

  it('shows the loading skeleton, then a retryable error', async () => {
    mockGet.mockImplementation(() => Promise.reject(apiError(500, 'INTERNAL_SERVER_ERROR')));
    renderScreen(<PlacementDetail placementId={PLACEMENT_ID} />);
    expect(screen.getByLabelText('Loading placement')).toBeInTheDocument();
    expect(await screen.findByRole('button', { name: 'Retry' })).toBeInTheDocument();
  });

  it('shows the denied state on a 403', async () => {
    mockGet.mockImplementation(() => Promise.reject(apiError(403, 'FORBIDDEN')));
    renderScreen(<PlacementDetail placementId={PLACEMENT_ID} />);
    expect(await screen.findByText('Access denied')).toBeInTheDocument();
  });
});
