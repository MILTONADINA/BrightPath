/**
 * BP-TENANT-PROVISION-001 with ADR-007 Amendment 4 point 7 (INV-AUTHZ-152):
 * when the backend answers AUTH.ELEVATION.REQUIRED the provisioning screen
 * opens the mounted step-up for PLATFORM_TENANT_LIFECYCLE and the dialog sends
 * the digests of that exact provisioning request; the same intent is retried
 * once, only after the server granted the step-up. Cancel keeps the refusal.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';

const api = vi.hoisted(() => ({ post: vi.fn(), get: vi.fn() }));
vi.mock('@/lib/api/backendApi', () => ({ backendApi: api }));
vi.mock('@/hooks/useOffline', () => ({ useNetworkStatus: () => ({ isOnline: true }) }));
const session = vi.hoisted(() => ({ fetch: vi.fn() }));
vi.mock('@/lib/web-session/bff-session-http', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/web-session/bff-session-http')>()),
  bffRequest: (_fetcher: unknown, request: unknown) => session.fetch(request),
  rederiveCeremonyCsrf: async () => null,
}));
vi.mock('@/lib/web-session/csrf-proof', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/web-session/csrf-proof')>()),
  getCsrfProof: () => 'csrf-proof',
}));

import { StepUpProvider } from '@/components/web-session/useStepUp';
import { provisioningStepUpBinding } from '@/lib/web-session/provisioning-step-up-binding';
import { ProvisioningStatusPanel } from '@/pages/platform/tenant-lifecycle/ProvisioningStatusPanel';

const FACTOR = { ref: '1b2c3d4e-5f60-4a7b-8c9d-0e1f2a3b4c5d', label: 'Phone' };
const committed = {
  tenant_id: '77777777-7777-4777-8777-777777777777',
  organization_ids: ['88888888-8888-4888-8888-888888888888'],
  state: 'COMMITTED',
  owner_state: 'INVITED_NOT_ACCEPTED',
  owner_invitation_expires_at: '2027-01-01T00:00:00.000Z',
  recovery_hint: null,
};
const elevationRequired = () =>
  Object.assign(new Error('AUTH.ELEVATION.REQUIRED'), {
    isAxiosError: true,
    response: { status: 403, data: { error: { code: 'AUTH.ELEVATION.REQUIRED' } } },
  });

function fillForm() {
  fireEvent.change(screen.getByLabelText(/Owner work email/), { target: { value: 'principal@example-hill.example' } });
  fireEvent.change(screen.getByLabelText(/Country code/), { target: { value: 'ke' } });
  fireEvent.change(screen.getByLabelText(/Institution type/), { target: { value: 'secondary_school' } });
  fireEvent.change(screen.getByLabelText(/School name/), { target: { value: 'Example Hill School' } });
  fireEvent.click(screen.getByLabelText(/accepted the legal terms/));
}

function confirmStepUp() {
  const password = document.querySelector<HTMLInputElement>('#step-up-password');
  const code = document.querySelector<HTMLInputElement>('#step-up-code');
  if (!password || !code) throw new Error('step-up fields not mounted');
  fireEvent.change(password, { target: { value: 'correct horse battery' } });
  fireEvent.change(code, { target: { value: '123456' } });
  const dialog = screen.getByRole('dialog', { name: 'Confirm it is you' });
  fireEvent.click(within(dialog).getByRole('button', { name: /confirm/i }));
}

function mount() {
  render(
    <StepUpProvider factors={[FACTOR]}>
      <ProvisioningStatusPanel />
    </StepUpProvider>,
  );
  fillForm();
  fireEvent.click(screen.getByRole('button', { name: 'Send request' }));
}

describe('BP-TENANT-PROVISION-001 provisioning sends a step-up bound to its own request', () => {
  beforeEach(() => {
    vi.stubEnv('VITE_PORTAL_SESSION_MODE', 'bff');
    session.fetch.mockResolvedValue({
      status: 200,
      body: { purpose: 'PLATFORM_TENANT_LIFECYCLE', expires_at: new Date(Date.now() + 60_000).toISOString() },
    });
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    api.post.mockReset();
    session.fetch.mockReset();
  });

  it('elevates with the digests of the request it then retries, once, with the same intent', async () => {
    api.post.mockRejectedValueOnce(elevationRequired()).mockResolvedValueOnce({ data: committed });
    mount();
    await screen.findByRole('dialog', { name: 'Confirm it is you' });
    confirmStepUp();
    expect(await screen.findByText(`Tenant: ${committed.tenant_id}`)).toBeInTheDocument();

    expect(api.post).toHaveBeenCalledTimes(2);
    const [first, second] = api.post.mock.calls;
    expect(second[1]).toEqual(first[1]);
    expect(second[2].headers['Idempotency-Key']).toBe(first[1].intent_id);

    expect(session.fetch).toHaveBeenCalledTimes(1);
    const elevate = session.fetch.mock.calls[0][0];
    const binding = await provisioningStepUpBinding(first[1]);
    expect(elevate).toMatchObject({ method: 'POST', path: '/elevate', csrf: true });
    expect(elevate.body).toEqual({
      purpose: 'PLATFORM_TENANT_LIFECYCLE',
      password: 'correct horse battery',
      factor_ref: FACTOR.ref,
      code: '123456',
      idempotency_key: binding.idempotencyKey,
      evidence_digest: binding.evidenceDigest,
    });
    expect(elevate.body.idempotency_key).toMatch(/^sha256:[0-9a-f]{64}$/);
    expect(elevate.body.evidence_digest).toMatch(/^sha256:[0-9a-f]{64}$/);
  });

  it('cancelling the step-up keeps the refusal and sends nothing more', async () => {
    api.post.mockRejectedValueOnce(elevationRequired());
    mount();
    const dialog = await screen.findByRole('dialog', { name: 'Confirm it is you' });
    fireEvent.click(within(dialog).getByRole('button', { name: /cancel/i }));
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Confirm it is you' })).toBeNull());
    expect(api.post).toHaveBeenCalledTimes(1);
    expect(session.fetch).not.toHaveBeenCalled();
    expect(screen.queryByText(`Tenant: ${committed.tenant_id}`)).toBeNull();
  });

  it('a step-up the server refuses is not followed by a retry', async () => {
    session.fetch.mockResolvedValue({ status: 403, body: { error: { code: 'AUTH.ELEVATION.REQUIRED' } } });
    api.post.mockRejectedValueOnce(elevationRequired());
    mount();
    await screen.findByRole('dialog', { name: 'Confirm it is you' });
    confirmStepUp();
    await waitFor(() => expect(session.fetch).toHaveBeenCalledTimes(1));
    expect(api.post).toHaveBeenCalledTimes(1);
  });

  it('a request that needs no step-up is sent once and opens no dialog', async () => {
    api.post.mockResolvedValueOnce({ data: committed });
    mount();
    expect(await screen.findByText(`Tenant: ${committed.tenant_id}`)).toBeInTheDocument();
    expect(api.post).toHaveBeenCalledTimes(1);
    expect(session.fetch).not.toHaveBeenCalled();
    expect(screen.queryByRole('dialog', { name: 'Confirm it is you' })).toBeNull();
  });
});
