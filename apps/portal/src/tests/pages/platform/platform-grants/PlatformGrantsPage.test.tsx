/**
 * List A BP-GRANT-ISSUE-001 / BP-GRANT-REVOKE-001, platform operator scope:
 * POST /access/role-grants/platform and /platform/:id/revocations behind a
 * PLATFORM_ROLE_GRANT step-up. The page gates on the capability projection's
 * operations only (feature-30 FR-001: a label grants nothing); unadmitted
 * operations hide the form whatever the role label says; the retry after
 * step-up re-sends the identical intent.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StepUpProvider } from '@/components/web-session/useStepUp';
import { setCsrfProof } from '@/lib/web-session/csrf-proof';
import { isStatusUrl, statusBodyOf } from '@/lib/web-session/bff-preprincipal-wire.fixture';
import PlatformGrantsPage from '@/pages/platform/platform-grants/PlatformGrantsPage';
import { platformGrantAdmission } from '@/pages/platform/platform-grants/platform-grants-api';
import { emittable } from '@/tests/support/capability-stand-in';

const mocks = vi.hoisted(() => ({
  post: vi.fn(), fetch: vi.fn(), admitted: ['BP-GRANT-ISSUE-001', 'BP-GRANT-REVOKE-001'],
}));
vi.mock('@/lib/api/backend-api-client', () => ({ backendApi: { get: vi.fn(), post: mocks.post } }));
vi.mock('@/components/navigation/capability-projection/useCapabilityProjection', () => ({
  useCapabilityProjection: () => ({ status: 'ready', fetchedAtMs: Date.now(), admitted: emittable(mocks.admitted) }),
}));

const RECIPIENT = '22222222-2222-4222-8222-222222222222';
const GRANT = '33333333-3333-4333-8333-333333333333';
const factor = '1b2c3d4e-5f60-4a7b-8c9d-0e1f2a3b4c5d';
const secret = 'ceremony-only-password';
const view = (state: string) => ({ id: GRANT, tenant_id: null, organization_id: null, principal_id: RECIPIENT,
  role: 'platform_operator', granted_by: 'actor', effective_from: '2026-11-22T00:00:00Z', effective_to: null,
  state, revoked_at: null, replayed: false });

function mount() {
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <StepUpProvider><PlatformGrantsPage /></StepUpProvider>
  </QueryClientProvider>);
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.admitted = ['BP-GRANT-ISSUE-001', 'BP-GRANT-REVOKE-001'];
  vi.stubEnv('VITE_PORTAL_SESSION_MODE', 'bff');
  vi.stubGlobal('fetch', mocks.fetch); setCsrfProof('a'.repeat(43));
  mocks.fetch.mockImplementation(async (url: string) => new Response(JSON.stringify(
    url.endsWith('/mfa/factors') ? [{ factor_ref: factor }] :
      // A step-up rotates the session handle, so the client re-reads the status for the new CSRF proof.
      isStatusUrl(url) ? statusBodyOf({ userId: '44444444-4444-4444-8444-444444444444', tenantId: null,
        role: 'platform_operator', mustChangePassword: false }, 'b'.repeat(43)) :
        { purpose: 'PLATFORM_ROLE_GRANT', expires_at: '2026-11-22T12:15:00Z' }), { status: 200 }));
});
afterEach(() => { cleanup(); vi.unstubAllEnvs(); vi.unstubAllGlobals(); setCsrfProof(null); });

describe('platform grants page', () => {
  it('admits each operation from the fresh projection alone; a label is not an input', () => {
    const ready = { status: 'ready' as const, fetchedAtMs: Date.now(), admitted: emittable(['BP-GRANT-ISSUE-001']) };
    expect(platformGrantAdmission(ready)).toEqual({ issue: true, revoke: false });
    expect(platformGrantAdmission({ ...ready, admitted: new Set<string>() })).toEqual({ issue: false, revoke: false });
    expect(platformGrantAdmission({ ...ready, fetchedAtMs: 0 })).toEqual({ issue: false, revoke: false });
  });

  it('refuses a platform label that carries no admitted operation', () => {
    mocks.admitted = [];
    mount();
    expect(screen.getByText('Platform access management is not available for this account.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Grant platform access' })).toBeNull();
  });

  it('admits the operations a grant backs whatever the role label says', () => {
    mocks.admitted = ['BP-GRANT-ISSUE-001', 'BP-GRANT-REVOKE-001'];
    mount();
    expect(screen.queryByText('Platform access management is not available for this account.')).toBeNull();
    expect(screen.getByRole('button', { name: 'Remove platform access' })).toBeTruthy();
  });

  it('issues after a PLATFORM_ROLE_GRANT step-up, re-sending the identical intent, then offers revocation of that grant', async () => {
    mocks.post.mockRejectedValueOnce({ response: { data: { error: { code: 'AUTH.ELEVATION.REQUIRED' } } } });
    mocks.post.mockResolvedValueOnce({ data: view('ACTIVE') });
    mount();
    fireEvent.change(screen.getByLabelText(/^Recipient profile ID/), { target: { value: RECIPIENT } });
    fireEvent.change(screen.getByLabelText('Grant reason (optional)'), { target: { value: 'Second operator' } });
    fireEvent.click(screen.getByRole('button', { name: 'Grant platform access' }));
    fireEvent.change(await screen.findByLabelText(/Current password/), { target: { value: secret } });
    fireEvent.change(document.querySelector('#step-up-code')!, { target: { value: '123456' } });
    fireEvent.click(screen.getByRole('button', { name: 'Confirm' }));
    expect(await screen.findByText(`Platform access granted. Grant ${GRANT} is ACTIVE.`)).toBeTruthy();
    expect(mocks.post.mock.calls).toHaveLength(2);
    expect(mocks.post.mock.calls[1]).toEqual(mocks.post.mock.calls[0]);
    const [url, body, config] = mocks.post.mock.calls[0];
    expect(url).toBe('/access/role-grants/platform');
    expect(Object.keys(body).sort()).toEqual(['intent_id', 'principal_id', 'reason']);
    expect(body).toMatchObject({ principal_id: RECIPIENT, reason: 'Second operator' });
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
    const ceremony = mocks.fetch.mock.calls.find(([u]) => u.endsWith('/elevate'))!;
    expect(JSON.parse(ceremony[1].body)).toMatchObject({ purpose: 'PLATFORM_ROLE_GRANT' });
    expect((screen.getByLabelText(/^Platform grant ID/) as HTMLInputElement).value).toBe(GRANT);
  });

  it('revokes a platform grant with a reason and shows the server state', async () => {
    mocks.post.mockResolvedValue({ data: view('REVOKED') });
    mount();
    fireEvent.change(screen.getByLabelText(/^Platform grant ID/), { target: { value: GRANT } });
    fireEvent.change(screen.getByLabelText('Removal reason (optional)'), { target: { value: 'Rotation' } });
    fireEvent.click(screen.getByRole('button', { name: 'Remove platform access' }));
    expect(await screen.findByText(`Platform access removed. Grant ${GRANT} is REVOKED.`)).toBeTruthy();
    expect(mocks.post.mock.calls[0][0]).toBe(`/access/role-grants/platform/${GRANT}/revocations`);
    expect(mocks.post.mock.calls[0][1]).toMatchObject({ reason: 'Rotation' });
  });

  it('renders a typed refusal without claiming success and keeps the same request for retry', async () => {
    mocks.post.mockRejectedValue({ response: { data: { error: { code: 'ACCESS.GRANT.SELF_ESCALATION' } } } });
    mount();
    fireEvent.change(screen.getByLabelText(/^Recipient profile ID/), { target: { value: RECIPIENT } });
    fireEvent.click(screen.getByRole('button', { name: 'Grant platform access' }));
    expect(await screen.findByText(/cannot grant access to yourself/i)).toBeTruthy();
    expect(screen.queryByText(/Platform access granted/)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Retry same request' }));
    await waitFor(() => expect(mocks.post).toHaveBeenCalledTimes(2));
    expect(mocks.post.mock.calls[1]).toEqual(mocks.post.mock.calls[0]);
  });
});
