/**
 * Feature 41 FR-010 route gate (AC4): every route table the portal composes is
 * walked. A screen that one route mounts behind the gate must not be mounted by
 * another route without it. Screens are compared by the module their lazy
 * loader imports, or by the component itself when it is not lazy.
 */
import { isValidElement, lazy, type ComponentType, type ReactNode } from 'react';
import type { RouteObject } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';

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

interface Mount { path: string; screen: unknown; gated: boolean }

function screensIn(node: ReactNode, path: string, gated: boolean, out: Mount[]): void {
  if (Array.isArray(node)) {
    node.forEach((child) => screensIn(child, path, gated, out));
    return;
  }
  if (!isValidElement<Record<string, unknown>>(node)) return;
  const { type, props } = node;
  if (type === RBACRouteWrapper) {
    out.push({ path, screen: screenKey(props.Component), gated: gated || Boolean(props.teacherEntry) });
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
});
