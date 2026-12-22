/**
 * FR-001 (BP-BLUEPRINT-0246-001 / BP-BLUEPRINT-0246-AC-001), portal side:
 * every /hr/* route that depends on a catalogued, unadmitted prototype HR
 * operation resolves to the neutral "not available" page, the prototype leave
 * screens are no longer routed, and the employment screens are mounted behind
 * rbacRoute.
 */
import { describe, it, expect, vi } from 'vitest';
import type { ReactElement } from 'react';
import type { RouteObject } from 'react-router-dom';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import {
  ADMITTED_HR_PROTOTYPE_OPERATION_IDS,
  CONTAINED_HR_ROUTES,
  UNCONTAINED_HR_ROUTES,
  isHrRouteAdmitted,
} from '../hrRouteContainment';

vi.mock('@/components/layout/RoleBasedLayout', () => ({ RoleBasedLayout: () => null }));
vi.mock('../../../routes/route-utils', () => ({
  RBACRouteWrapper: (props: { path: string; Component: unknown }) => props,
}));
vi.mock('@/utils/lazyWithRetry', () => ({
  lazyWithRetry: (_loader: unknown, name: string) => ({ lazyName: name }),
}));

import { adminRoutes } from '../../../routes/admin.routes';
import FeatureNotAvailablePage from '../FeatureNotAvailablePage';

/** Read as text (no backend import into the portal build), like attendance-roles-parity.test.ts. */
const CATALOGUE = readFileSync(
  path.join(process.cwd(), '../../backend/src/staff/hr-prototype-containment.catalogue.ts'),
  'utf8',
);
const CATALOGUE_IDS = new Set([...CATALOGUE.matchAll(/\bid:\s*'([^']+)'/g)].map((m) => m[1]));

function screenFor(routePath: string): unknown {
  const route = adminRoutes.find((r: RouteObject) => r.path === routePath);
  if (!route) return undefined;
  const element = route.children?.[0]?.element as ReactElement<{ Component: { lazyName?: string } }> | undefined;
  return element?.props.Component?.lazyName;
}

describe('FR-001 portal HR route containment', () => {
  it('only references operation ids that exist in the backend containment catalogue', () => {
    expect(CATALOGUE_IDS.size).toBeGreaterThan(0);
    for (const route of CONTAINED_HR_ROUTES) {
      for (const id of route.operations) expect(CATALOGUE_IDS.has(id)).toBe(true);
    }
  });

  it('admits nothing while the backend admitted set is empty', () => {
    expect(CATALOGUE).toMatch(/ADMITTED_HR_PROTOTYPE_OPERATION_IDS: ReadonlySet<string> =\s*new Set(<string>)?\(\s*\)/);
    expect(ADMITTED_HR_PROTOTYPE_OPERATION_IDS.size).toBe(0);
    expect(CONTAINED_HR_ROUTES.some(isHrRouteAdmitted)).toBe(false);
  });

  it('routes every contained /hr/* path to the neutral not-available page', () => {
    expect(CONTAINED_HR_ROUTES.length).toBeGreaterThan(0);
    for (const route of CONTAINED_HR_ROUTES) expect(screenFor(route.path)).toBe('FeatureNotAvailablePage');
  });

  it('keeps only HR routes that need no prototype operation', () => {
    const hrPaths = adminRoutes.map((r: RouteObject) => r.path).filter((p): p is string => !!p && p.startsWith('/hr/'));
    const live = hrPaths.filter((p) => screenFor(p) !== 'FeatureNotAvailablePage');
    expect(live.sort()).toEqual([...UNCONTAINED_HR_ROUTES].sort());
  });

  it('does not route any prototype leave screen', () => {
    const names = adminRoutes.map((r: RouteObject) => screenFor(r.path ?? ''));
    for (const name of ['StaffLeaveRequests', 'LeaveBalanceManagement', 'LeaveManagement', 'LeaveManagementDashboard']) {
      expect(names).not.toContain(name);
    }
  });

  it('mounts the employment screens behind rbacRoute', () => {
    expect(screenFor('/employment/report-concern')).toBe('ReportConcernPage');
    expect(screenFor('/employment/my-concerns')).toBe('MyConcernsPage');
    expect(screenFor('/employment/cases/:caseId')).toBe('CaseWorkspacePage');
    expect(screenFor('/employment/staff/:staffId/exits/:transitionId')).toBe('ExitChecklistPage');
  });

  it('the not-available page names no feature and links nowhere into it', () => {
    render(
      <MemoryRouter>
        <FeatureNotAvailablePage />
      </MemoryRouter>,
    );
    expect(screen.getByRole('heading', { name: /not available/i })).toBeInTheDocument();
    expect(screen.queryByText(/leave/i)).not.toBeInTheDocument();
    expect(screen.getAllByRole('link').map((a) => a.getAttribute('href'))).toEqual(['/']);
  });
});
