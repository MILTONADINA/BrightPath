/**
 * Feature 36 FR-021 (BP-TENANT-DOMAIN-VERIFY-001): the domain panel shows the
 * provider challenge to place in DNS; verify names only the outstanding
 * challenge (never a client DNS answer); DOMAIN_PROOF_INVALID is typed;
 * rotate and remove are separate transitions; remove needs a reason and the
 * exact domain; each mutation carries intent_id bound to the Idempotency-Key.
 */
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const api = vi.hoisted(() => ({ backendApi: { post: vi.fn(), get: vi.fn() } }));
vi.mock('@/lib/backend-api', () => api);

import DomainClaimPanel from '../DomainClaimPanel';

const BASE = '/platform/tenants/tenant-1/domain-claims';
const claim = (over: Record<string, unknown> = {}) => ({
  id: 'claim-1',
  tenant_id: 'tenant-1',
  domain: 'school.example.org',
  state: 'pending',
  challenge_ref: 'bp-challenge-abc12345',
  challenge_expires_at: '2026-11-13T00:00:00Z',
  verified_at: null,
  removed_at: null,
  version: 1,
  ...over,
});

async function requestClaim() {
  await userEvent.type(await screen.findByLabelText(/Domain/), 'school.example.org');
  await userEvent.click(screen.getByRole('button', { name: 'Request' }));
}

describe('FR-021 domain claim panel', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    api.backendApi.get.mockResolvedValue({ data: { items: [], next_cursor: null } });
    Object.defineProperty(navigator, 'onLine', { value: true, configurable: true });
  });

  it('requests a claim and shows the provider challenge to place in DNS', async () => {
    api.backendApi.post.mockResolvedValue({ data: claim() });
    render(<DomainClaimPanel tenantId="tenant-1" />);
    await requestClaim();
    await waitFor(() => expect(api.backendApi.post).toHaveBeenCalledTimes(1));
    const [path, body, config] = api.backendApi.post.mock.calls[0];
    expect(path).toBe(BASE);
    expect(body).toEqual({ domain: 'school.example.org', intent_id: expect.any(String) });
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
    expect(await screen.findByText('bp-challenge-abc12345')).toBeTruthy();
    expect(screen.getByText(/add a TXT record named _brightpath-verify\./)).toBeTruthy();
  });

  it('verify sends only the outstanding challenge reference', async () => {
    api.backendApi.post
      .mockResolvedValueOnce({ data: claim() })
      .mockResolvedValueOnce({ data: claim({ state: 'verified', verified_at: '2026-11-12T02:00:00Z', version: 2 }) });
    render(<DomainClaimPanel tenantId="tenant-1" />);
    await requestClaim();
    await userEvent.click(await screen.findByRole('button', { name: 'Verify' }));
    await waitFor(() => expect(api.backendApi.post).toHaveBeenCalledTimes(2));
    const [path, body] = api.backendApi.post.mock.calls[1];
    expect(path).toBe(`${BASE}/claim-1/verify`);
    expect(Object.keys(body).sort()).toEqual(['challenge_ref', 'intent_id']);
    expect(body.challenge_ref).toBe('bp-challenge-abc12345');
    expect(await screen.findByText('Verified')).toBeTruthy();
  });

  it('a stale or replayed proof is a typed refusal and the claim stays unbound', async () => {
    api.backendApi.post
      .mockResolvedValueOnce({ data: claim() })
      .mockRejectedValueOnce({ response: { status: 409, data: { code: 'TENANT.DOMAIN.PROOF_INVALID' } } });
    render(<DomainClaimPanel tenantId="tenant-1" />);
    await requestClaim();
    await userEvent.click(await screen.findByRole('button', { name: 'Verify' }));
    expect(await screen.findByText(/could not be verified with the current challenge/)).toBeTruthy();
    expect(screen.getByText('Waiting for verification')).toBeTruthy();
  });

  it('rotate issues a new challenge as its own transition', async () => {
    api.backendApi.post
      .mockResolvedValueOnce({ data: claim() })
      .mockResolvedValueOnce({ data: claim({ challenge_ref: 'bp-challenge-new98765', version: 2 }) });
    render(<DomainClaimPanel tenantId="tenant-1" />);
    await requestClaim();
    await userEvent.click(await screen.findByRole('button', { name: 'Rotate challenge' }));
    await waitFor(() => expect(api.backendApi.post.mock.calls[1][0]).toBe(`${BASE}/claim-1/rotate`));
    expect(await screen.findByText('bp-challenge-new98765')).toBeTruthy();
  });

  it('remove needs a reason and the exact domain', async () => {
    api.backendApi.post
      .mockResolvedValueOnce({ data: claim() })
      .mockResolvedValueOnce({ data: claim({ state: 'removed', removed_at: '2026-11-12T03:00:00Z', challenge_ref: null }) });
    render(<DomainClaimPanel tenantId="tenant-1" />);
    await requestClaim();
    const remove = await screen.findByRole('button', { name: 'Remove domain' });
    await userEvent.type(screen.getByLabelText('Confirmation'), 'school.example.org');
    expect(remove).toHaveProperty('disabled', true);
    await userEvent.type(screen.getByLabelText(/Reason for removal/), 'Domain lapsed');
    await userEvent.click(remove);
    await waitFor(() => expect(api.backendApi.post).toHaveBeenCalledTimes(2));
    expect(api.backendApi.post.mock.calls[1]).toEqual([
      `${BASE}/claim-1/remove`,
      { reason: 'Domain lapsed', intent_id: expect.any(String) },
      expect.anything(),
    ]);
  });

  it('an ungranted caller sees only the neutral denied state', async () => {
    api.backendApi.post.mockRejectedValue({ response: { status: 403, data: { code: 'LIFECYCLE.OPERATION.NOT_GRANTED' } } });
    render(<DomainClaimPanel tenantId="tenant-1" />);
    await requestClaim();
    expect(await screen.findByText('This action is not available for your account.')).toBeTruthy();
  });
});
