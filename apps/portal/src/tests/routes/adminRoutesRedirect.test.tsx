/**
 * Regression tests for the query-preserving alias redirects in admin.routes.tsx.
 *
 * R6-29: the QuotaBlockDialog "Upgrade Plan" CTA deep-links to
 * /settings/billing?upgrade=true. The alias route redirects to
 * /finance/subscription-billing — a plain <Navigate to="/finance/..."> would
 * drop the query string, silently losing the upgrade context. The redirect must
 * now forward search params.
 */
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';
import { createMemoryRouter, RouterProvider, useLocation, type RouteObject } from 'react-router-dom';

// Stub lazyWithRetry so importing adminRoutes doesn't pull real lazy pages.
vi.mock('@/utils/lazyWithRetry', () => ({
  lazyWithRetry: () => () => <div>lazy</div>,
}));

// rbacRoute is only used for the (irrelevant-to-this-test) protected routes.
vi.mock('@/routes/route-helpers', () => ({
  rbacRoute: (path: string) => ({ path, element: <div>protected</div> }),
}));

import { adminRoutes } from '@/routes/admin.routes';

function findAlias(path: string): RouteObject {
  const route = adminRoutes.find((r) => r.path === path);
  if (!route) throw new Error(`alias route ${path} not found`);
  return route;
}

function Destination() {
  const { pathname, search } = useLocation();
  return <div data-testid="dest">{pathname + search}</div>;
}

function renderRedirect(aliasPath: string, destPath: string, initialUrl: string) {
  const router = createMemoryRouter(
    [findAlias(aliasPath), { path: destPath, element: <Destination /> }],
    { initialEntries: [initialUrl] }
  );
  render(<RouterProvider router={router} />);
}

describe('admin.routes query-preserving redirects', () => {
  it('forwards ?upgrade=true through the /settings/billing alias', () => {
    renderRedirect('/settings/billing', '/finance/subscription-billing', '/settings/billing?upgrade=true');
    expect(screen.getByTestId('dest').textContent).toBe('/finance/subscription-billing?upgrade=true');
  });

  it('redirects /settings/billing with no params cleanly', () => {
    renderRedirect('/settings/billing', '/finance/subscription-billing', '/settings/billing');
    expect(screen.getByTestId('dest').textContent).toBe('/finance/subscription-billing');
  });

  it('forwards params through the /settings/subscription alias', () => {
    renderRedirect('/settings/subscription', '/finance/subscription-billing', '/settings/subscription?upgrade=true&plan=pro');
    expect(screen.getByTestId('dest').textContent).toBe('/finance/subscription-billing?upgrade=true&plan=pro');
  });
});
