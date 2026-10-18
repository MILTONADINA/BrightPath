/**
 * End-to-end join of the two halves the sibling tests cover separately: the
 * real route element (RoleBasedLayout > RBACRoute > page) driven by the real
 * `useCapabilities` role policy for a given role.
 */
import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { RouterProvider, createMemoryRouter, Outlet } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { sharedRoutes } from '@/routes/shared.routes';

const auth = vi.hoisted(() => ({ roles: ['teacher'] as string[] }));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 'u1' },
    profile: { id: 'u1', tenant_id: 't1' },
    roles: auth.roles.map((role) => ({ role })),
    isLoading: false,
    hasRole: (role: string) => auth.roles.includes(role),
    hasAnyRole: (wanted: string[]) => wanted.some((r) => auth.roles.includes(r)),
    hasPermission: vi.fn(),
    getRoleHierarchy: vi.fn(() => 0),
  }),
}));

vi.mock('@/hooks/useEntitlements', () => ({
  useEntitlements: () => ({
    hasFeature: vi.fn(() => true),
    isLoading: false,
    entitlements: [],
  }),
}));

vi.mock('@/lib/api/hod', () => ({
  fetchHodCapabilities: vi.fn().mockResolvedValue({ verifyGrades: false, departmentIds: [] }),
}));

vi.mock('@/lib/auth/securityAuditLogger', () => ({ logUnauthorizedAccess: vi.fn() }));

// The chrome (sidebar/header/PWA prompts) is irrelevant to the guard under test.
vi.mock('@/components/layout/RoleBasedLayout', () => ({
  RoleBasedLayout: () => <Outlet />,
}));

vi.mock('@/hooks/useNotifications', () => ({
  useNotifications: () => ({ data: [], isLoading: false, error: null }),
  useUnreadNotificationsCount: () => ({ data: 0 }),
  useMarkNotificationAsRead: () => ({ mutate: vi.fn(), isPending: false }),
  useMarkAllNotificationsAsRead: () => ({ mutate: vi.fn(), isPending: false }),
  useDeleteNotification: () => ({ mutate: vi.fn(), isPending: false }),
}));

vi.mock('@/pages/platform/NotificationCenter', () => ({
  default: () => <h1>Notification Delivery Analytics</h1>,
  NotificationCenter: () => <h1>Notification Delivery Analytics</h1>,
}));

function renderAt(path: string, roles: string[]) {
  auth.roles = roles;
  const router = createMemoryRouter(
    [...sharedRoutes, { path: '*', element: <p>home redirect</p> }],
    { initialEntries: [path] },
  );
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
}

describe('notification routes through the real guard', () => {
  it('a teacher at /notifications sees the user inbox and never the platform analytics page', async () => {
    renderAt('/notifications', ['teacher']);
    expect(
      await screen.findByRole('heading', { name: 'Notification Center' }),
    ).toBeInTheDocument();
    expect(screen.queryByText('Notification Delivery Analytics')).not.toBeInTheDocument();
    expect(screen.queryByText('Access Denied')).not.toBeInTheDocument();
  });

  it('a teacher at /messaging/notifications never reaches the platform analytics page', async () => {
    // /messaging/notifications is not a universal route: the guard sends a
    // teacher home. What matters here is that analytics never renders.
    renderAt('/messaging/notifications', ['teacher']);
    await screen.findByText('home redirect');
    expect(screen.queryByText('Notification Delivery Analytics')).not.toBeInTheDocument();
  });
});
