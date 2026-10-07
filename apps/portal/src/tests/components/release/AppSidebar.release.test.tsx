/**
 * INV-AUTHZ-034 — when the release, not role assignment, empties the sidebar,
 * the sidebar says so. The generic text ("contact your administrator to assign
 * roles") would be untrue, and "could not check" must never read as "nothing is
 * available" (INV-TRUTH-001).
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const state = vi.hoisted(() => ({
  items: [] as { href: string; label: string; icon: unknown }[],
  admission: { active: false, status: 'inactive' } as { active: boolean; status: string },
  mobile: false,
}));

vi.mock('@/hooks/useRoleNavigation', () => ({
  useRoleNavigation: () => ({ navigationItems: state.items, primaryRole: 'admin', homeRoute: '/dashboard' }),
}));
vi.mock('@/hooks/useReleaseAdmission', () => ({ useReleaseAdmission: () => state.admission }));
vi.mock('@/hooks/useMobile', () => ({ useIsMobile: () => state.mobile }));
vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

import { AppSidebar } from '@/components/layout/AppSidebar';

const renderSidebar = () =>
  render(
    <MemoryRouter>
      <AppSidebar />
    </MemoryRouter>,
  );

const GENERIC_DESKTOP = 'Contact your administrator';
const GENERIC_MOBILE = 'Please contact your administrator to assign roles and permissions.';

describe('AppSidebar empty states', () => {
  beforeEach(() => {
    state.items = [];
    state.admission = { active: false, status: 'inactive' };
    state.mobile = false;
  });

  it('keeps the generic role-assignment text when profile-driven navigation is off', () => {
    renderSidebar();
    expect(screen.getByText(GENERIC_DESKTOP)).toBeInTheDocument();
    expect(screen.queryByText('Not available')).toBeNull();
  });

  it('keeps the generic mobile text when profile-driven navigation is off', () => {
    state.mobile = true;
    renderSidebar();
    fireEvent.click(screen.getByLabelText('Open sidebar'));
    expect(screen.getByText('Navigation not available.')).toBeInTheDocument();
    expect(screen.getByText(GENERIC_MOBILE)).toBeInTheDocument();
  });

  it.each([
    ['nothing', 'Not available', 'Nothing is available in this release yet.'],
    ['ready', 'Not available', 'Nothing is available to you in this release.'],
    ['error', 'Retry', "We couldn't check what's available."],
    ['loading', 'Checking', "Checking what's available…"],
  ])('says so on the desktop rail and the mobile sheet when the release is %s', (status, short, title) => {
    state.admission = { active: true, status };
    const { unmount } = renderSidebar();
    expect(screen.getByText(short)).toBeInTheDocument();
    expect(screen.queryByText(GENERIC_DESKTOP)).toBeNull();
    unmount();

    state.mobile = true;
    renderSidebar();
    fireEvent.click(screen.getByLabelText('Open sidebar'));
    expect(screen.getByText(title)).toBeInTheDocument();
    expect(screen.queryByText(GENERIC_MOBILE)).toBeNull();
    expect(screen.queryByText('Navigation not available.')).toBeNull();
  });

  it('lists the admitted items and no empty-state text when there are some', () => {
    state.admission = { active: true, status: 'ready' };
    state.items = [{ href: '/admin/audit-logs', label: 'Audit logs', icon: () => null }];
    renderSidebar();
    expect(screen.getByRole('link', { name: 'Audit logs' })).toHaveAttribute('href', '/admin/audit-logs');
    expect(screen.queryByText('Not available')).toBeNull();
  });
});
