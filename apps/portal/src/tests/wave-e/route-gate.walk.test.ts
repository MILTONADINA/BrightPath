/**
 * Feature 41 FR-010 route gate (AC4): every route table the portal composes is
 * walked. A screen that one route mounts behind the gate must not be mounted by
 * another route without it. Screens are compared by the module their lazy
 * loader imports, or by the component itself when it is not lazy.
 */
import { isValidElement, lazy, type ComponentType, type ReactNode } from 'react';
import type { RouteObject } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

vi.mock('@/utils/lazyWithRetry', () => ({
  lazyWithRetry: (load: () => Promise<{ default: ComponentType }>) => lazy(load),
}));

import { teacherRoutes } from '@/routes/teacher.routes';
import { sharedRoutes } from '@/routes/shared.routes';
import { principalRoutes } from '@/routes/principal.routes';
import { financeRoutes } from '@/routes/finance.routes';
import { parentRoutes } from '@/routes/parent.routes';
import { studentRoutes } from '@/routes/student.routes';
import { adminRoutes } from '@/routes/admin.routes';
import { platformRoutes } from '@/routes/platform.routes';
import { ownerRoutes } from '@/routes/owner.routes';
import { examRoutes } from '@/routes/exam.routes';
import { tertiaryAttendanceRoutes } from '@/routes/tertiary-attendance.routes';
import { hodRoutes } from '@/routes/hod.routes';
import { supportRoutes, nurseRoutes, counselorRoutes } from '@/routes/support.routes';
import { vendorRoutes } from '@/routes/vendor.routes';
import { localePolicyRoutes } from '@/routes/locale-policy.routes';
import { academicVersionRoutes } from '@/routes/academic-versions.routes';
import { cohortExportRoutes } from '@/routes/exports.routes';
import { admissionsRoutes } from '@/routes/admissions.routes';
import { identityPublicRoutes } from '@/routes/identity.routes';
import { getPublicRoutes } from '@/routes/public.routes';
import { RBACRouteWrapper } from '@/routes/route-utils';
import { RoleBasedLayout } from '@/routes/route-helpers';
import { TeacherEntryGate } from '@/components/navigation/capability-projection/TeacherEntryGate';
import { entryAdmitted, gateDecidesAccess, ROUTE_DECLARATIONS } from '@/components/navigation/capability-projection/teacherEntries';
import { portalRouteInBuild } from '@/routes/release-profile-routes';
import { ErrorBoundary } from '@/components/shared/ErrorBoundary';
import { LoadingSpinner } from '@/components/shared/LoadingSpinner';

const Layout = ({ children }: { children: ReactNode }) => children;
const TABLES: RouteObject[] = [
  ...teacherRoutes, ...sharedRoutes, ...principalRoutes, ...financeRoutes, ...parentRoutes, ...studentRoutes,
  ...adminRoutes, ...platformRoutes, ...ownerRoutes, ...examRoutes, ...tertiaryAttendanceRoutes, ...hodRoutes,
  ...supportRoutes, ...nurseRoutes, ...counselorRoutes, ...vendorRoutes, ...localePolicyRoutes,
  ...academicVersionRoutes, ...cohortExportRoutes(), ...admissionsRoutes, ...identityPublicRoutes,
  ...getPublicRoutes({ publicLayout: Layout, protectedLayout: Layout }),
];

/** Plumbing that is not a screen. */
const PLUMBING: unknown[] = [RoleBasedLayout, ErrorBoundary, LoadingSpinner, Layout];

/** A stable name for a screen component: what its loader imports. */
function screenKey(component: unknown): unknown {
  const payload = typeof component === 'object' && component !== null ? Reflect.get(component, '_payload') : undefined;
  if (!payload) return component;
  const source = String(Reflect.get(payload, '_result'));
  const module = source.match(/["'](\/src\/[^"']+?)(?:\?[^"']*)?["']/)?.[1];
  if (!module) return component;
  const named = source.match(/default:\s*\w+\.(\w+)/)?.[1] ?? 'default';
  return `${module}#${named}`;
}

interface Mount { path: string; screen: unknown; gated: boolean; entry?: string }

function screensIn(node: ReactNode, path: string, gated: boolean, out: Mount[]): void {
  if (Array.isArray(node)) {
    node.forEach((child) => screensIn(child, path, gated, out));
    return;
  }
  if (!isValidElement<Record<string, unknown>>(node)) return;
  const { type, props } = node;
  if (type === RBACRouteWrapper) {
    const entry = typeof props.teacherEntry === 'string' ? props.teacherEntry : undefined;
    out.push({ path, screen: screenKey(props.Component), gated: gated || Boolean(entry), entry });
    return;
  }
  const isGate = type === TeacherEntryGate;
  if (!isGate && typeof type !== 'symbol' && !PLUMBING.includes(type)) {
    const children = props.children;
    // A wrapper with element children (a guard) is not itself the screen.
    if (!isValidElement(children) && !Array.isArray(children)) out.push({ path, screen: screenKey(type), gated });
  }
  screensIn(props.children as ReactNode, path, gated || isGate, out);
}

function walk(routes: RouteObject[], parent: string, out: Mount[] = []): Mount[] {
  for (const route of routes) {
    const path = route.path?.startsWith('/') ? route.path : [parent, route.path].filter(Boolean).join('/');
    screensIn(route.element, path, false, out);
    if (route.children) walk(route.children, path, out);
  }
  return out;
}

describe('route table walk', () => {
  const mounts = walk(TABLES, '');

  it('reads screens from the tables, including the gated ones', () => {
    expect(mounts.length).toBeGreaterThan(200);
    expect(mounts.filter((m) => m.gated).map((m) => m.path)).toContain('/grades/class-entry');
  });

  it('mounts no gated screen through an ungated route', () => {
    const gated = new Set(mounts.filter((m) => m.gated).map((m) => m.screen));
    expect(mounts.filter((m) => !m.gated && gated.has(m.screen)).map((m) => m.path)).toEqual([]);
  });

  afterEach(() => { vi.unstubAllEnvs(); });

  /** Where the role check steps aside for the gate: the two sets must be the same, both ways. */
  it('exempts from the role check exactly the built addresses whose gate has an opening operation', () => {
    vi.stubEnv('MODE', 'production');
    const routed = mounts.filter((m) => m.path.startsWith('/') && portalRouteInBuild(m.path));
    const judged = [...new Set(routed
      .filter((m) => m.entry && ROUTE_DECLARATIONS[m.entry].opens.length > 0)
      .map((m) => m.path))].sort();
    const exempt = [...new Set(routed.filter((m) => gateDecidesAccess(m.path)).map((m) => m.path))].sort();
    expect(judged).toContain('/attendance/configured/mark');
    expect(exempt).toEqual(judged);
    for (const path of ['/students/roster-batch', '/grades', '/teacher/grade-entry/a1/extra', '/dashboard']) {
      expect(gateDecidesAccess(path), path).toBe(false);
    }
  });

  /** A screen the gate closes is one a reader of the wave's report has to know about. */
  it('names, in the wave E report, every built address the gate holds closed even with every requirement admitted', () => {
    vi.stubEnv('MODE', 'production');
    const catalogued = new Set(Object.values(ROUTE_DECLARATIONS)
      .flatMap((declaration) => Object.values(declaration.operations))
      .filter((requirement): requirement is string => requirement !== null));
    const closed = [...new Set(mounts
      .filter((m) => m.entry && m.path.startsWith('/') && portalRouteInBuild(m.path) && !entryAdmitted(m.entry, catalogued))
      .map((m) => m.path))].sort();
    const report: { out_of_lane_needs: string[]; screens_still_withheld: { screen: string }[] } =
      JSON.parse(readFileSync(resolve(process.cwd(), '../../docs/evidence/b86-wave-e-r2-report.json'), 'utf8'));
    const named = new Set([...report.screens_still_withheld.map((s) => s.screen), ...report.out_of_lane_needs]
      .flatMap((line) => line.match(/\/[A-Za-z0-9:_/-]+/g) ?? []));
    // FR-047 (BM-207): the class list is catalogued, so the marking address is no longer held closed.
    expect(closed).not.toContain('/attendance/configured/mark');
    expect(closed).toContain('/students');
    expect(closed.filter((path) => !named.has(path))).toEqual([]);
  });

  it('exempts nothing in a non-release build', () => {
    expect(mounts.filter((m) => gateDecidesAccess(m.path))).toEqual([]);
  });
});
