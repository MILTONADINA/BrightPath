/**
 * US-90.10 (BP-BLUEPRINT-0588-AC-001): after key rotation and a source correction the old
 * bytes still verify with their historical key and show "superseded by" the corrected
 * issuance; issuance and retrieval are online-only.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen } from '@testing-library/react';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
const online = vi.hoisted(() => ({ value: true }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: api }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' } }) }));
vi.mock('@/hooks/usePermissions', () => ({ usePermissions: () => ({ hasAnyRole: () => true }) }));
vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => online.value }));
vi.mock('@/components/shared/PageHeader', () => ({
  PageHeader: ({ title }: { title: string }) => <h1>{title}</h1>,
}));

import TranscriptRequests from '../TranscriptRequests';
import { IssuanceVerificationPanel } from './IssuanceVerificationPanel';
import { verificationSummary } from './transcript-labels';
import { apiError, ISSUANCE, ISSUANCE_RECORD, QUEUE_ROW, renderWithQuery } from './transcript-test-utils';

const CORRECTED_ID = '44444444-4444-4444-8444-444444444444';
const ROTATED_AND_CORRECTED = {
  ...ISSUANCE_RECORD,
  superseded_by: CORRECTED_ID,
  verification: { ...ISSUANCE_RECORD.verification, key_state: 'superseded' },
};

describe('US-90.10 old bytes stay verifiable after rotation and correction', () => {
  beforeEach(() => {
    api.get.mockReset();
    api.post.mockReset();
    online.value = true;
  });

  it('verifies with the historical key and points to the corrected issuance', async () => {
    api.get.mockResolvedValue({ data: ROTATED_AND_CORRECTED });
    renderWithQuery(<IssuanceVerificationPanel issuanceId={ISSUANCE.id} canRetrieve={false} disabled={false} />);
    const panel = await screen.findByTestId('issuance-verification');
    expect(panel).toHaveTextContent('Verifies. Signed with key v3 (superseded).');
    expect(panel).toHaveTextContent(`Superseded by issuance ${CORRECTED_ID}.`);
    expect(api.get).toHaveBeenCalledWith(`/grades/transcript-issuances/${ISSUANCE.id}/record`);
  });

  it('never reports a pass when the key is missing or the signature fails', () => {
    expect(
      verificationSummary({ ...ISSUANCE_RECORD, verification: { ...ISSUANCE_RECORD.verification, key_found: false } }),
    ).toEqual({ tone: 'error', text: 'Issuer key v3 not found. Not verifiable.' });
    expect(
      verificationSummary({
        ...ISSUANCE_RECORD,
        verification: { ...ISSUANCE_RECORD.verification, signature_valid: false },
      }).tone,
    ).toBe('error');
    expect(verificationSummary(ISSUANCE_RECORD)).toEqual({
      tone: 'success',
      text: 'Verifies. Signed with key v3 (active).',
    });
  });

  it('disables every effect while offline and says the queue is online-only', async () => {
    online.value = false;
    api.get.mockImplementation((url: string) =>
      Promise.resolve({ data: url === '/university/registrar/transcripts' ? [QUEUE_ROW] : null }),
    );
    renderWithQuery(<TranscriptRequests />);
    expect(screen.getByTestId('transcript-online-only')).toHaveTextContent('Online only');
    expect(await screen.findByRole('button', { name: 'Issue' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Label' })).toBeDisabled();
  });

  it('shows denied and error-with-retry states for the queue', async () => {
    api.get.mockRejectedValueOnce(apiError(403));
    const denied = renderWithQuery(<TranscriptRequests />);
    expect(await screen.findByTestId('transcript-state-denied')).toBeInTheDocument();
    denied.unmount();

    api.get.mockRejectedValueOnce(apiError(500)).mockResolvedValue({ data: [] });
    renderWithQuery(<TranscriptRequests />);
    const error = await screen.findByTestId('transcript-state-error');
    fireEvent.click(error.querySelector('button') as HTMLButtonElement);
    expect(await screen.findByText('No transcript requests')).toBeInTheDocument();
  });
});
