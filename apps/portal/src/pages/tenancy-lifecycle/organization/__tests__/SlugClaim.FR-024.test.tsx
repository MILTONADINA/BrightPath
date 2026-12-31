/**
 * Feature 36 FR-024 (BP-TENANT-SLUG-CLAIM-001): reserve, confirm and release
 * are separate transitions, each with its own intent bound to the
 * Idempotency-Key; a retry after a lost response reuses the intent (one
 * claim); SLUG_CONFLICT is typed; release needs the exact slug; the copy
 * states a slug grants no access; a missing grant shows the neutral state.
 */
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const api = vi.hoisted(() => ({ backendApi: { post: vi.fn(), get: vi.fn() } }));
// The owner's step-up in front of the panels is proved by
// BP-UX-SURFACE-AUTHORITY-001.ownerScreens.FR-009e.test.tsx; these tests read the panels.
vi.mock('../OwnerStepUpGate', () => ({
  default: ({ children }: { children: import('react').ReactNode }) => <>{children}</>,
}));
vi.mock('@/lib/backend-api', () => api);
const auth = vi.hoisted(() => ({
  useAuth: () => ({ isLoading: false, getCurrentTenantId: () => 'tenant-1' }),
}));
vi.mock('@/contexts/AuthContext', () => auth);

import SlugClaimPanel from '../SlugClaimPanel';
import TenantClaimsPage from '../TenantClaimsPage';

const claim = (over: Record<string, unknown> = {}) => ({
  id: 'claim-1',
  tenant_id: 'tenant-1',
  slug: 'hillside',
  state: 'reserved',
  expires_at: '2026-11-13T00:00:00Z',
  confirmed_at: null,
  released_at: null,
  version: 1,
  ...over,
});

async function reserve(slug = 'hillside') {
  await userEvent.type(await screen.findByLabelText(/Organization address/), slug);
  await userEvent.click(screen.getByRole('button', { name: 'Reserve' }));
}

describe('FR-024 slug claim panel', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    api.backendApi.get.mockResolvedValue({ data: { items: [], next_cursor: null } });
    Object.defineProperty(navigator, 'onLine', { value: true, configurable: true });
  });

  it('reserves the exact slug with an intent bound to the Idempotency-Key', async () => {
    api.backendApi.post.mockResolvedValue({ data: claim() });
    render(<SlugClaimPanel tenantId="tenant-1" />);
    await reserve();
    await waitFor(() => expect(api.backendApi.post).toHaveBeenCalledTimes(1));
    const [path, body, config] = api.backendApi.post.mock.calls[0];
    expect(path).toBe('/platform/tenants/tenant-1/slug-claims');
    expect(body).toEqual({ slug: 'hillside', intent_id: expect.any(String) });
    expect(config.headers['Idempotency-Key']).toBe(body.intent_id);
    expect(await screen.findByText('Reserved, not yet confirmed')).toBeTruthy();
  });

  it('a retry after a lost response reuses the reserve intent (one owner)', async () => {
    api.backendApi.post.mockRejectedValueOnce(new Error('network')).mockResolvedValueOnce({ data: claim() });
    render(<SlugClaimPanel tenantId="tenant-1" />);
    await reserve();
    expect(await screen.findByRole('alert')).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: 'Reserve' }));
    await waitFor(() => expect(api.backendApi.post).toHaveBeenCalledTimes(2));
    expect(api.backendApi.post.mock.calls[1][1].intent_id).toBe(api.backendApi.post.mock.calls[0][1].intent_id);
  });

  it('SLUG_CONFLICT is shown as a typed refusal', async () => {
    api.backendApi.post.mockRejectedValue({ response: { status: 409, data: { code: 'TENANT.SLUG.CONFLICT' } } });
    render(<SlugClaimPanel tenantId="tenant-1" />);
    await reserve();
    expect(await screen.findByText(/already reserved or not available/)).toBeTruthy();
  });

  it('confirm is its own transition with a different intent', async () => {
    api.backendApi.post
      .mockResolvedValueOnce({ data: claim() })
      .mockResolvedValueOnce({ data: claim({ state: 'confirmed', confirmed_at: '2026-11-12T01:00:00Z', version: 2 }) });
    render(<SlugClaimPanel tenantId="tenant-1" />);
    await reserve();
    await userEvent.click(await screen.findByRole('button', { name: 'Confirm address' }));
    await waitFor(() => expect(api.backendApi.post).toHaveBeenCalledTimes(2));
    const [path, body] = api.backendApi.post.mock.calls[1];
    expect(path).toBe('/platform/tenants/tenant-1/slug-claims/claim-1/confirm');
    expect(body.intent_id).not.toBe(api.backendApi.post.mock.calls[0][1].intent_id);
    expect(await screen.findByText('Confirmed')).toBeTruthy();
  });

  it('release requires the exact slug', async () => {
    api.backendApi.post
      .mockResolvedValueOnce({ data: claim() })
      .mockResolvedValueOnce({ data: claim({ state: 'released', released_at: '2026-11-12T01:00:00Z' }) });
    render(<SlugClaimPanel tenantId="tenant-1" />);
    await reserve();
    const release = await screen.findByRole('button', { name: 'Release address' });
    await userEvent.type(screen.getByLabelText('Confirmation'), 'Hillside');
    expect(release).toHaveProperty('disabled', true);
    await userEvent.clear(screen.getByLabelText('Confirmation'));
    await userEvent.type(screen.getByLabelText('Confirmation'), 'hillside');
    await userEvent.click(release);
    await waitFor(() =>
      expect(api.backendApi.post.mock.calls[1][0]).toBe('/platform/tenants/tenant-1/slug-claims/claim-1/release'),
    );
  });

  it('an ungranted caller sees only the neutral denied state', async () => {
    api.backendApi.post.mockRejectedValue({ response: { status: 403, data: { code: 'LIFECYCLE.OPERATION.NOT_GRANTED' } } });
    render(<SlugClaimPanel tenantId="tenant-1" />);
    await reserve();
    expect(await screen.findByText('This action is not available for your account.')).toBeTruthy();
  });

  it('offline: nothing is sent', async () => {
    Object.defineProperty(navigator, 'onLine', { value: false, configurable: true });
    render(<SlugClaimPanel tenantId="tenant-1" />);
    await reserve();
    expect(await screen.findByText('You are offline; nothing was saved.')).toBeTruthy();
    expect(api.backendApi.post).not.toHaveBeenCalled();
  });

  it('the claims page states that a claim grants no access', () => {
    render(<TenantClaimsPage />);
    expect(screen.getByText(/never signs anyone in or gives access/)).toBeTruthy();
  });
});
