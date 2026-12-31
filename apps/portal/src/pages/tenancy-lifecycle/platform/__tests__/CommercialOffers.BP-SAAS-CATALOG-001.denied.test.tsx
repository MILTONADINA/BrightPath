/**
 * BP-SAAS-CATALOG-001 (feature 36 FR-009, Release Status List C): the operator
 * without the catalogue grant receives 403 LIFECYCLE.OPERATION.NOT_GRANTED
 * (pinned server-side by commercial-offer.BP-SAAS-CATALOG-001.refusal.spec.ts).
 * The offers page must render the product's neutral denied state for that
 * code (feature 36 UX: "denied state is neutral and reveals nothing"), not the
 * generic failure, and never a list, an empty list or an invented plan.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { screen } from '@testing-library/react';

const mockGet = vi.fn();
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'approver-2' } }) }));
vi.mock('@/components/navigation/capability-projection/useCapabilityProjection', () => ({ useIsOperationAdmitted: () => true }));
vi.mock('@/lib/backend-api', () => ({
  backendApi: { get: (...a: unknown[]) => mockGet(...a), post: vi.fn() },
}));

import CommercialOffersPage from '../CommercialOffersPage';
import { DENIED_COPY } from '../../lifecycle-screen-shared';
import { refusal, renderWithClient } from './render-helpers';

describe('BP-SAAS-CATALOG-001 commercial offers denied state', () => {
  beforeEach(() => {
    mockGet.mockReset();
  });

  it('BP-SAAS-CATALOG-001: 403 LIFECYCLE.OPERATION.NOT_GRANTED renders the neutral denied state, not a failure', async () => {
    mockGet.mockRejectedValue(refusal('LIFECYCLE.OPERATION.NOT_GRANTED', 403));
    renderWithClient(<CommercialOffersPage />);
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(DENIED_COPY);
    // The denied variant is the informational alert; a failure is the error one.
    expect(alert.className).toMatch(/MuiAlert-colorInfo/);
    expect(alert.className).not.toMatch(/MuiAlert-colorError/);
    expect(screen.queryByText('No offers have been drafted yet.')).not.toBeInTheDocument();
    expect(screen.queryByRole('table', { name: 'Commercial offers' })).not.toBeInTheDocument();
    expect(screen.queryByText(/free plan/i)).not.toBeInTheDocument();
  });

  it('BP-SAAS-CATALOG-001: an unknown server failure stays the error variant (the denied state is code-driven)', async () => {
    mockGet.mockRejectedValue(refusal('INTERNAL.ERROR', 500));
    renderWithClient(<CommercialOffersPage />);
    const alert = await screen.findByRole('alert');
    expect(alert.className).toMatch(/MuiAlert-colorError/);
    expect(alert).not.toHaveTextContent(DENIED_COPY);
  });
});
