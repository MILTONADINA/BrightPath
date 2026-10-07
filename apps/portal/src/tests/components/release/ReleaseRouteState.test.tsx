/**
 * INV-AUTHZ-034 — the states a user sees when the release does not include a
 * page, or when we could not find out. They must state a fact about the
 * release, never blame the user's role, keep the two cases distinct
 * (INV-TRUTH-001), and offer a way out when one exists.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const nav = vi.hoisted(() => ({ items: [] as { href: string; label: string }[] }));
const auth = vi.hoisted(() => ({ signOut: vi.fn().mockResolvedValue(undefined) }));

vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ signOut: auth.signOut }) }));

vi.mock('@/hooks/useRoleNavigation', () => ({
  useRoleNavigation: () => ({ navigationItems: nav.items, primaryRole: 'admin', homeRoute: '/dashboard' }),
}));
vi.mock('@/components/layout/RoleBasedLayout', () => ({
  RoleBasedLayout: ({ children }: { children?: React.ReactNode }) => (
    <div data-testid="shell">{children}</div>
  ),
}));
vi.mock('@/components/shared/ErrorState', () => ({
  ErrorState: ({ title, message, retry }: { title?: string; message?: string; retry?: () => void }) => (
    <div role="alert">
      <h2>{title}</h2>
      <p>{message}</p>
      <button onClick={retry}>Retry</button>
    </div>
  ),
}));

import { ReleaseNotAvailable } from '@/components/release/ReleaseNotAvailable';
import { ReleaseRouteState } from '@/components/release/ReleaseRouteState';

const inRouter = (ui: React.ReactElement) => render(<MemoryRouter>{ui}</MemoryRouter>);

describe('ReleaseNotAvailable', () => {
  it('says the page is not part of the release, as the page heading, without blaming the role', () => {
    inRouter(<ReleaseNotAvailable reason="NOT_ADMITTED" />);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
      "This page isn't available in this release",
    );
    const text = document.body.textContent ?? '';
    expect(text).toContain('ask your administrator');
    expect(text).not.toMatch(/assign roles|permission/i);
  });

  it('says nothing is switched on when the release answered with a refusal', () => {
    inRouter(<ReleaseNotAvailable reason="NOTHING_AVAILABLE" />);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
      "BrightPath isn't available in this release yet",
    );
    expect(screen.queryByRole('link')).toBeNull();
  });

  it('offers a way out only when there is a page to go to', () => {
    const { unmount } = inRouter(<ReleaseNotAvailable reason="NOT_ADMITTED" />);
    expect(screen.queryByRole('link')).toBeNull();
    unmount();
    inRouter(<ReleaseNotAvailable reason="NOT_ADMITTED" homeHref="/admin/audit-logs" />);
    const link = screen.getByRole('link', { name: 'Go to an available page' });
    expect(link).toHaveAttribute('href', '/admin/audit-logs');
  });
});

describe('ReleaseRouteState', () => {
  beforeEach(() => {
    nav.items = [];
    auth.signOut.mockClear();
  });

  it('wraps a denial in the application shell by default and links to the first page the user can open', () => {
    nav.items = [
      { href: '/academic/calendar', label: 'Calendar' },
      { href: '/admin/audit-logs', label: 'Audit' },
    ];
    inRouter(<ReleaseRouteState release={{ kind: 'denied', reason: 'NOT_ADMITTED' }} />);
    const shell = screen.getByTestId('shell');
    expect(shell).toContainElement(screen.getByTestId('release-not-available'));
    expect(screen.getByRole('link', { name: 'Go to an available page' })).toHaveAttribute(
      'href',
      '/academic/calendar',
    );
  });

  it('renders without the shell when the caller is already inside one, and then offers to sign out', () => {
    inRouter(<ReleaseRouteState release={{ kind: 'denied', reason: 'NOT_ADMITTED' }} withLayout={false} />);
    expect(screen.queryByTestId('shell')).toBeNull();
    expect(screen.getByTestId('release-not-available')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Sign out' }));
    expect(auth.signOut).toHaveBeenCalledTimes(1);
  });

  it('does not duplicate sign-out inside the shell, whose user menu already has it', () => {
    inRouter(<ReleaseRouteState release={{ kind: 'denied', reason: 'NOT_ADMITTED' }} />);
    expect(screen.queryByRole('button', { name: 'Sign out' })).toBeNull();
  });

  it('offers no link when nothing is navigable', () => {
    inRouter(<ReleaseRouteState release={{ kind: 'denied', reason: 'NOTHING_AVAILABLE' }} />);
    expect(screen.queryByRole('link')).toBeNull();
  });

  it('renders a failed check as a retryable error, never as "not available"', () => {
    const retry = vi.fn();
    inRouter(<ReleaseRouteState release={{ kind: 'error', retry }} />);
    expect(screen.getByRole('alert')).toHaveTextContent("Unable to check what's available");
    expect(screen.queryByTestId('release-not-available')).toBeNull();
    expect(document.body.textContent).not.toContain("isn't available in this release");
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(retry).toHaveBeenCalledTimes(1);
  });
});
