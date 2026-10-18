import { Suspense, type ComponentType, type ReactElement } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { sharedRoutes } from '@/routes/shared.routes';
import { platformRoutes } from '@/routes/platform.routes';

vi.mock('@/hooks/useNotifications', () => ({
  useNotifications: () => ({ data: [], isLoading: false, error: null }),
  useUnreadNotificationsCount: () => ({ data: 0 }),
  useMarkNotificationAsRead: () => ({ mutate: vi.fn(), isPending: false }),
  useMarkAllNotificationsAsRead: () => ({ mutate: vi.fn(), isPending: false }),
  useDeleteNotification: () => ({ mutate: vi.fn(), isPending: false }),
}));

// Marker stand-in for the platform-admin analytics page: it must never render
// on a user-facing route.
vi.mock('@/pages/platform/NotificationCenter', () => ({
  default: () => <h1>Notification Delivery Analytics</h1>,
  NotificationCenter: () => <h1>Notification Delivery Analytics</h1>,
}));

const componentFor = (
  routes: typeof sharedRoutes,
  path: string,
): ComponentType => {
  const route = routes.find((candidate) => candidate.path === path);
  expect(route).toBeDefined();
  const element = route?.children?.[0].element as ReactElement<{
    Component: ComponentType;
  }>;
  return element.props.Component;
};

describe('notification routes', () => {
  it.each(['/notifications', '/messaging/notifications'])(
    'renders the user inbox, never the platform analytics page, at %s',
    async (path) => {
      const Component = componentFor(sharedRoutes, path);
      render(
        <MemoryRouter>
          <Suspense fallback={null}>
            <Component />
          </Suspense>
        </MemoryRouter>,
      );
      expect(
        await screen.findByRole('heading', { name: 'Notification Center' }),
      ).toBeInTheDocument();
      expect(
        screen.queryByText('Notification Delivery Analytics'),
      ).not.toBeInTheDocument();
    },
  );

  it('keeps the platform analytics page on its platform-admin route', async () => {
    const Component = componentFor(
      platformRoutes as typeof sharedRoutes,
      '/platform-admin/notifications',
    );
    render(
      <MemoryRouter>
        <Suspense fallback={null}>
          <Component />
        </Suspense>
      </MemoryRouter>,
    );
    expect(
      await screen.findByText('Notification Delivery Analytics'),
    ).toBeInTheDocument();
  });
});
