/**
 * FR-005 (BP-RELEASE-AC-001) and FR-007 (BP-GLOBAL-AC-008) on the ROUTED ICT
 * dashboard. The /it/dashboard route is mounted, but an installed route never
 * enables an operation: the server's release-disabled answer (or a missing
 * capability) makes the routed page show only its denied state, with no data.
 * Navigation stays absent under FIRST_SCHOOL_PORTAL_V1 (no client profile
 * signal exists to gate it on). Behaviour test; the server remains the
 * enforcement point.
 */
import type { ComponentType } from 'react';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { RouterProvider, createMemoryRouter, type RouteObject } from 'react-router-dom';
import { envelopeError, page, TICKET } from './ict-test-utils';

const mockGet = vi.fn();
let online = true;

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: { get: (...a: unknown[]) => mockGet(...a), post: vi.fn(), patch: vi.fn() },
}));
vi.mock('@/hooks/useOnlineStatus', () => ({ useOnlineStatus: () => online }));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u-9', tenant_id: 't-1' } }) }));
vi.mock('@/lib/utils/timezone', () => ({ useTenantTimezone: () => 'UTC' }));
// The shell layout and client RBAC wrapper are presentation controls that are
// not under test here; they are replaced so the routed component renders as-is.
vi.mock('@/components/layout/RoleBasedLayout', async () => {
  const { createElement } = await import('react');
  const { Outlet } = await import('react-router-dom');
  return { RoleBasedLayout: () => createElement(Outlet) };
});
vi.mock('@/routes/route-utils', async () => {
  const { createElement, Suspense } = await import('react');
  return {
    RBACRouteWrapper: ({ Component }: { Component: ComponentType }) =>
      createElement(Suspense, { fallback: null }, createElement(Component)),
  };
});

import { supportRoutes } from '@/routes/support.routes';
import { addSupportNavItems } from '@/hooks/useRoleNavigation/nav-support';
import type { NavItem } from '@/hooks/useRoleNavigation/types';

const STATS = { openTickets: 0, resolvedToday: 0, activeDevices: 0, criticalIssues: 0 };

function routeGets(map: Record<string, () => Promise<unknown>>) {
  mockGet.mockImplementation((url: string) => (map[url] ?? (() => Promise.resolve({ data: { capabilities: [] } })))());
}

function itRoute(): RouteObject {
  const route = supportRoutes.find((r) => r.path === '/it/dashboard');
  if (!route) throw new Error('/it/dashboard is not mounted');
  return route;
}

function renderRoutedPage() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 }, mutations: { retry: false } },
  });
  const router = createMemoryRouter([itRoute()], { initialEntries: ['/it/dashboard'] });
  return render(<QueryClientProvider client={client}><RouterProvider router={router} /></QueryClientProvider>);
}

function rejectAll(status: number, code: string) {
  const fail = () => Promise.reject(envelopeError(status, code, 'req-denied'));
  routeGets({
    '/it-support/stats': fail,
    '/it-support/tickets': fail,
    '/it-support/capabilities': fail,
    '/it-support/devices': fail,
    '/it-support/services': fail,
    '/it-support/integration-changes': fail,
  });
}

function expectNoData() {
  expect(screen.queryByRole('region', { name: 'Support counts' })).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /open ticket:/i })).not.toBeInTheDocument();
  expect(screen.queryByText(TICKET.title)).not.toBeInTheDocument();
  expect(screen.queryByText('Open tickets')).not.toBeInTheDocument();
  expect(screen.queryByText('req-denied')).not.toBeInTheDocument();
}

describe('FR-005 the ICT dashboard route is mounted but server-denied', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    online = true;
  });

  it('mounts /it/dashboard in supportRoutes', () => {
    expect(supportRoutes.map((r) => r.path)).toContain('/it/dashboard');
  });

  it('adds no IT Support navigation item, even when every route is accessible', () => {
    const items: NavItem[] = [];
    addSupportNavItems((item) => items.push(item), () => true);
    expect(items.some((i) => i.href === '/it/dashboard' || /it support/i.test(i.label))).toBe(false);
  });

  it.each([
    [503, 'RELEASE_AUTHORITY_UNAVAILABLE'],
    [404, 'RELEASE.OPERATION.DISABLED'],
    [503, 'RELEASE.AUTHORITY.UNAVAILABLE'],
  ])('routed page shows only the denied state for %s %s', async (status, code) => {
    rejectAll(status, code);
    renderRoutedPage();
    expect(await screen.findByRole('heading', { level: 1, name: 'ICT support' })).toBeInTheDocument();
    // The whole page collapses to one denied view once the server answers.
    await waitFor(() => {
      expect(screen.getAllByTestId('ict-denied')).toHaveLength(1);
      expect(screen.queryByRole('tablist')).not.toBeInTheDocument();
    });
    expect(screen.queryByRole('button', { name: 'New ticket' })).not.toBeInTheDocument();
    expect(screen.queryByRole('tablist')).not.toBeInTheDocument();
    expectNoData();
  });

  it('routed page shows the denied state and no data for a 403 missing capability', async () => {
    rejectAll(403, 'FORBIDDEN');
    renderRoutedPage();
    const denied = await screen.findByTestId('ict-denied');
    expect(denied).toHaveTextContent('You do not have access to this.');
    const tablist = screen.getByRole('tablist', { name: 'ICT support sections' });
    expect(within(tablist).getAllByRole('tab').map((t) => t.textContent)).toEqual(['Tickets']);
    expectNoData();
  });
});

describe('FR-007 states on the routed ICT dashboard', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    online = true;
  });

  it('shows an MUI skeleton (not a plain loading paragraph) while loading', async () => {
    routeGets({
      '/it-support/stats': () => new Promise(() => undefined),
      '/it-support/tickets': () => new Promise(() => undefined),
    });
    renderRoutedPage();
    const loading = await screen.findByRole('status', { name: 'Loading tickets' });
    expect(loading).toHaveAttribute('aria-busy', 'true');
    expect(loading.querySelector('.MuiSkeleton-root')).not.toBeNull();
    expect(screen.queryByText(/loading tickets\.\.\./i)).not.toBeInTheDocument();
  });

  it('shows the "No open tickets" empty state for a genuinely empty list', async () => {
    routeGets({
      '/it-support/stats': () => Promise.resolve({ data: STATS }),
      '/it-support/tickets': () => Promise.resolve(page([])),
    });
    renderRoutedPage();
    expect((await screen.findAllByText('No open tickets')).length).toBeGreaterThan(0);
  });

  it('shows an error alert with retry and the request id', async () => {
    let calls = 0;
    routeGets({
      '/it-support/stats': () => Promise.resolve({ data: STATS }),
      '/it-support/tickets': () => (++calls === 1
        ? Promise.reject(envelopeError(500, 'INTERNAL_SERVER_ERROR', 'req-route-1'))
        : Promise.resolve(page([TICKET]))),
    });
    renderRoutedPage();
    const alert = await screen.findByTestId('ict-error-unknown');
    expect(alert).toHaveAttribute('role', 'alert');
    expect(alert).toHaveTextContent('req-route-1');
    await userEvent.setup().click(within(alert).getByRole('button', { name: 'Try again' }));
    expect(await screen.findByRole('button', { name: /open ticket: projector/i })).toBeInTheDocument();
  });

  it('shows the offline banner and disables the new-ticket write', async () => {
    online = false;
    routeGets({
      '/it-support/stats': () => Promise.resolve({ data: STATS }),
      '/it-support/tickets': () => Promise.resolve(page([])),
    });
    renderRoutedPage();
    const banner = await screen.findByTestId('ict-offline-banner');
    expect(banner).toHaveAttribute('aria-live', 'polite');
    expect(banner).toHaveTextContent('nothing will be sent later');
    expect(screen.getByRole('button', { name: 'New ticket' })).toBeDisabled();
  });

  it('names its landmarks and controls and meets the 48px target', async () => {
    routeGets({
      '/it-support/stats': () => Promise.resolve({ data: { ...STATS, openTickets: 1 } }),
      '/it-support/tickets': () => Promise.resolve(page([TICKET])),
    });
    renderRoutedPage();
    const newTicket = await screen.findByRole('button', { name: 'New ticket' });
    expect(screen.getByRole('heading', { level: 1, name: 'ICT support' })).toBeInTheDocument();
    expect(await screen.findByRole('region', { name: 'Support counts' })).toBeInTheDocument();
    expect(screen.getByRole('tablist', { name: 'ICT support sections' })).toBeInTheDocument();
    expect(await screen.findByRole('list', { name: 'Support tickets' })).toBeInTheDocument();
    const row = screen.getByRole('button', { name: /open ticket: projector/i });
    const tab = screen.getByRole('tab', { name: 'Tickets' });
    for (const el of [newTicket, tab]) {
      expect(getComputedStyle(el).minHeight).toBe('48px');
      expect(getComputedStyle(el).minWidth).toBe('48px');
    }
    expect(getComputedStyle(row).minHeight).toBe('48px');
  });
});
