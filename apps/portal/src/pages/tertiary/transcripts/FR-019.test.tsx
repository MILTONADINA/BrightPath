/**
 * FR-019 (BP-BLUEPRINT-0588-001): retrieval uses a short-lived, object-specific backend
 * capability; the e-mail is a minimum disclosure notice, never the transcript.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: api }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' } }) }));

import { IssuanceVerificationPanel } from './IssuanceVerificationPanel';
import { apiError, ISSUANCE, ISSUANCE_RECORD, renderWithQuery } from './transcript-test-utils';

const NOTICE = {
  subject: 'A transcript is ready to retrieve',
  body: 'A transcript from registry-office (issuance 1) is ready. No transcript is attached to this message.',
};

function routeGets(download: () => Promise<unknown>) {
  api.get.mockImplementation((url: string) =>
    url.endsWith('/record') ? Promise.resolve({ data: ISSUANCE_RECORD }) : download(),
  );
}

describe('FR-019 capability-only retrieval', () => {
  beforeEach(() => {
    api.get.mockReset();
    api.post.mockReset();
    Object.assign(URL, { createObjectURL: vi.fn(() => 'blob:x'), revokeObjectURL: vi.fn() });
  });
  afterEach(() => vi.restoreAllMocks());

  it('mints a capability for this issuance and downloads with it in the header only', async () => {
    routeGets(() => Promise.resolve({ data: new Blob(['{}']) }));
    api.post.mockResolvedValue({
      data: { replayed: false, capability: 'cap-token', expires_at: '2026-02-03T08:05:00.000Z', email_notice: NOTICE },
    });
    renderWithQuery(<IssuanceVerificationPanel issuanceId={ISSUANCE.id} canRetrieve disabled={false} />);
    fireEvent.click(await screen.findByRole('button', { name: /Download through a short-lived link/ }));
    await waitFor(() => expect(api.get).toHaveBeenCalledTimes(2));
    const [mintUrl, mintBody, mintConfig] = api.post.mock.calls[0];
    expect(mintUrl).toBe(`/grades/transcript-issuances/${ISSUANCE.id}/capabilities`);
    expect(mintConfig.headers['Idempotency-Key']).toBe(mintBody.intent_id);
    const [downloadUrl, downloadConfig] = api.get.mock.calls[1];
    expect(downloadUrl).toBe(`/grades/transcript-issuances/${ISSUANCE.id}/download`);
    expect(downloadUrl).not.toContain('cap-token');
    expect(downloadConfig).toMatchObject({
      responseType: 'blob',
      headers: { 'X-Transcript-Capability': 'cap-token' },
    });
    const notice = await screen.findByTestId('issuance-email-notice');
    expect(notice).toHaveTextContent('E-mail notice (no attachment)');
    expect(notice).toHaveTextContent('No transcript is attached to this message.');
  });

  it('downloads nothing when the mint was a replay that returns no token', async () => {
    routeGets(() => Promise.reject(new Error('should not download')));
    api.post.mockResolvedValue({ data: { replayed: true, capability: null, expires_at: '2026-02-03T08:05:00.000Z' } });
    renderWithQuery(<IssuanceVerificationPanel issuanceId={ISSUANCE.id} canRetrieve disabled={false} />);
    fireEvent.click(await screen.findByRole('button', { name: /Download through a short-lived link/ }));
    expect(await screen.findByText(/already used/)).toBeInTheDocument();
    expect(api.get).toHaveBeenCalledTimes(1);
  });

  it('shows the closed retrieval window', async () => {
    routeGets(() => Promise.reject(apiError(410, 'TRANSCRIPT.RETRIEVAL.EXPIRED')));
    api.post.mockResolvedValue({ data: { replayed: false, capability: 'cap', expires_at: '2026-02-03T08:05:00.000Z' } });
    renderWithQuery(<IssuanceVerificationPanel issuanceId={ISSUANCE.id} canRetrieve disabled={false} />);
    fireEvent.click(await screen.findByRole('button', { name: /Download through a short-lived link/ }));
    expect(await screen.findByTestId('transcript-state-expired')).toBeInTheDocument();
  });

  it('offers no download control without the retrieval role', async () => {
    routeGets(() => Promise.reject(new Error('unused')));
    renderWithQuery(<IssuanceVerificationPanel issuanceId={ISSUANCE.id} canRetrieve={false} disabled={false} />);
    await screen.findByTestId('issuance-verification');
    expect(screen.queryByRole('button', { name: /Download/ })).toBeNull();
  });
});
