/**
 * INV-AUTHZ-034 — the setup and onboarding pages are authenticated but sit
 * outside ProtectedRoute, so the page layout that wraps them carries its own
 * release guard. Anonymous visitors still reach the page's own sign-in handling.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, configure } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import type { RouteRelease } from '@/hooks/useReleaseAdmission';

// A real lazy chunk, the navigation graph and a loaded CI worker can each take
// longer than Testing Library's one-second default to settle.
configure({ asyncUtilTimeout: 5000 });

const state = vi.hoisted(() => ({ release: { kind: 'inactive' } as RouteRelease }));

vi.mock('@/hooks/useReleaseAdmission', () => ({ useRouteRelease: () => state.release }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ user: { id: 'u1' } }) }));
vi.mock('@/components/auth/OnboardingGuard', () => ({
  OnboardingGuard: ({ children }: { children: React.ReactNode }) => <div data-testid="onboarding-guard">{children}</div>,
}));
vi.mock('@/components/navigation/CommandMenu', () => ({ CommandMenu: () => null }));
vi.mock('@/components/ProtectedRoute', () => ({ ProtectedRoute: () => null }));
vi.mock('@/components/shared/LoadingSpinner', () => ({ LoadingSpinner: () => <div data-testid="spinner" /> }));
// Pages are loaded through lazyWithRetry, which renders the module's default export.
vi.mock('@/pages/onboarding/Welcome', () => ({ default: () => <div data-testid="welcome" /> }));
vi.mock('@/pages/Setup', () => ({ default: () => <div data-testid="setup" /> }));
vi.mock('@/pages/Auth', () => ({ default: () => <div data-testid="sign-in" /> }));
vi.mock('@/pages/Help', () => ({ default: () => <div data-testid="help" />, HelpPage: () => <div data-testid="help" /> }));
vi.mock('@/components/release/ReleaseRouteState', () => ({
  default: ({ release, withLayout }: { release: RouteRelease; withLayout?: boolean }) => (
    <div data-testid="release-state" data-kind={release.kind} data-with-layout={String(withLayout)} />
  ),
}));

import { AppRoutes } from '@/routes';

const renderAt = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <AppRoutes />
    </MemoryRouter>,
  );

describe('the page layout for setup and onboarding', () => {
  beforeEach(() => {
    state.release = { kind: 'inactive' };
  });

  it.each([{ kind: 'inactive' }, { kind: 'allowed' }] as RouteRelease[])(
    'renders the onboarding page inside its guard when the release is %j',
    async (release) => {
      state.release = release;
      renderAt('/onboarding/welcome');
      expect(await screen.findByTestId('welcome')).toBeInTheDocument();
      expect(screen.getByTestId('onboarding-guard')).toContainElement(screen.getByTestId('welcome'));
      expect(screen.queryByTestId('release-state')).toBeNull();
    },
  );

  it('renders "not available" instead of the page, outside the shell, when the release does not admit it', async () => {
    state.release = { kind: 'denied', reason: 'NOT_ADMITTED' };
    renderAt('/onboarding/welcome');
    const blocked = await screen.findByTestId('release-state');
    expect(blocked).toHaveAttribute('data-kind', 'denied');
    expect(blocked).toHaveAttribute('data-with-layout', 'false');
    expect(screen.queryByTestId('welcome')).toBeNull();
    expect(screen.queryByTestId('onboarding-guard')).toBeNull();
  });

  it('guards the setup page the same way', async () => {
    state.release = { kind: 'denied', reason: 'NOTHING_AVAILABLE' };
    renderAt('/setup');
    expect(await screen.findByTestId('release-state')).toBeInTheDocument();
    expect(screen.queryByTestId('setup')).toBeNull();
  });

  it('renders a retryable error, not the page, when availability could not be checked', async () => {
    state.release = { kind: 'error', retry: vi.fn() };
    renderAt('/onboarding/welcome');
    expect(await screen.findByTestId('release-state')).toHaveAttribute('data-kind', 'error');
    expect(screen.queryByTestId('welcome')).toBeNull();
  });

  it.each<RouteRelease>([
    { kind: 'denied', reason: 'NOTHING_AVAILABLE' },
    { kind: 'error', retry: () => undefined },
    { kind: 'loading' },
  ])('never touches the public sign-in or help routes, whatever the release state is (%j)', async (release) => {
    state.release = release;
    const { unmount } = renderAt('/auth');
    expect(await screen.findByTestId('sign-in')).toBeInTheDocument();
    expect(screen.queryByTestId('release-state')).toBeNull();
    unmount();

    renderAt('/help');
    expect(await screen.findByTestId('help')).toBeInTheDocument();
    expect(screen.queryByTestId('release-state')).toBeNull();
  });

  it('waits while availability loads', () => {
    state.release = { kind: 'loading' };
    renderAt('/onboarding/welcome');
    expect(screen.getAllByTestId('spinner').length).toBeGreaterThan(0);
    expect(screen.queryByTestId('welcome')).toBeNull();
    expect(screen.queryByTestId('release-state')).toBeNull();
  });
});
