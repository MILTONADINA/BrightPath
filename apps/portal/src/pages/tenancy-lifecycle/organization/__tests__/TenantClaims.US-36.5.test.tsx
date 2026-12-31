/**
 * Feature 36 US-36.5 portal journey: the claims page states that a slug or a
 * verified domain grants no access, uses the caller's own tenant as the path
 * namespace, and shows the neutral denied state without a tenant.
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
const auth = vi.hoisted(() => ({ tenantId: 'tenant-1' as string | null }));
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ isLoading: false, getCurrentTenantId: () => auth.tenantId }),
}));

import TenantClaimsPage from '../TenantClaimsPage';

describe('US-36.5 tenant claims page', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    api.backendApi.get.mockResolvedValue({ data: { items: [], next_cursor: null } });
    auth.tenantId = 'tenant-1';
    Object.defineProperty(navigator, 'onLine', { value: true, configurable: true });
  });

  it('states that neither claim grants access', () => {
    render(<TenantClaimsPage />);
    expect(screen.getByText(/never signs anyone in or gives access to your organization or its schools/)).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Organization address' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Custom domain' })).toBeTruthy();
  });

  it("uses the caller's own tenant as the path namespace", async () => {
    api.backendApi.post.mockResolvedValue({
      data: { id: 'c1', tenant_id: 'tenant-1', slug: 'hillside', state: 'reserved', expires_at: null, confirmed_at: null, released_at: null, version: 1 },
    });
    render(<TenantClaimsPage />);
    await userEvent.type(await screen.findByRole('textbox', { name: 'Organization address' }), 'hillside');
    await userEvent.click(screen.getByRole('button', { name: 'Reserve' }));
    await waitFor(() => expect(api.backendApi.post.mock.calls[0][0]).toBe('/platform/tenants/tenant-1/slug-claims'));
  });

  it('without a tenant only the neutral denied state is shown', () => {
    auth.tenantId = null;
    render(<TenantClaimsPage />);
    expect(screen.getByText('This action is not available for your account.')).toBeTruthy();
    expect(screen.queryByRole('heading', { name: 'Custom domain' })).toBeNull();
  });

  it('offline banner is shown', () => {
    Object.defineProperty(navigator, 'onLine', { value: false, configurable: true });
    render(<TenantClaimsPage />);
    expect(screen.getByText('You are offline; nothing was saved.')).toBeTruthy();
  });
});
