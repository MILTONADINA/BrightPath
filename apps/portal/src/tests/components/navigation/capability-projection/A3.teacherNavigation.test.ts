/** BP-UX-WORKFLOW-SURFACE-001 / UX-NAV-AC-001: truthful teacher grant navigation. */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { addAcademicNavItems } from '@/hooks/useRoleNavigation/nav-academic';
import type { NavItem } from '@/hooks/useRoleNavigation/types';
import {
  capabilityRouteOwnsPath,
  ROLE_CAPABILITIES as LEGACY_ROLES,
} from '@/hooks/useCapabilities/capability-route-policy';
import type { CapabilityProjection } from '@/components/navigation/capability-projection/capabilityProjection.types';
import { filterNavigation } from '@/components/navigation/capability-projection/filterNavigation';
import { grantHomeRoute, routeAdmittedByGrant } from '@/components/navigation/capability-projection/grantRouting';
import { NAV_OPERATION_BINDINGS } from '@/components/navigation/capability-projection/navOperationBindings';
import { emittable } from '@/tests/support/capability-stand-in';

const NOW = 10_000;
const CONFIGURED = '/teacher/attendance/configured';
const SESSION = 'BP-ATTENDANCE-SESSION-001';
const GRADE_ENTRY = '/grades/class-entry';
const DRAFT = 'BP-GRADE-DRAFT-001';
const source = readFileSync(resolve(process.cwd(), '../../backend/src/auth/role-grants/first-school-role.catalogue.ts'), 'utf8');

// Read the closed catalogue, not a fabricated approximation of the teacher set.
function grants(role: string): string[] {
  const body = source.match(new RegExp(`  ${role}: Object\\.freeze\\(\\[([\\s\\S]*?)\\] as const\\)`))?.[1];
  if (!body) throw new Error(`Missing catalogue role: ${role}`);
  return Array.from(body.matchAll(/'(BP-[A-Z0-9:-]+)'/g), (match) => match[1]);
}

const ready = (ids: readonly string[]): CapabilityProjection => ({
  status: 'ready', admitted: emittable(ids), fetchedAtMs: NOW,
});
const teacher = grants('teacher');
const before = Object.fromEntries(Object.entries(NAV_OPERATION_BINDINGS).filter(([route]) => !route.startsWith('/teacher/') && route !== GRADE_ENTRY
  // Feature 31 (J044) added this way in after the base this case records.
  && route !== '/attendance/corrections'));

function teacherMenu(canAccessRoute: (path: string) => boolean): NavItem[] {
  const items: NavItem[] = [];
  addAcademicNavItems((item) => items.push(item), canAccessRoute);
  return items.filter((item) => item.href.startsWith('/teacher/') || item.href === GRADE_ENTRY);
}

const legacyUnbound = [
  '/teacher/home', '/teacher/dashboard', '/teacher/my-classes', '/teacher/attendance',
  '/teacher/assessments', '/teacher/grade-entry', '/teacher/grade-entry/assessment-1',
  '/teacher/materials', '/teacher/timetable', '/teacher/messages', '/teacher/analytics',
];

describe('A3 first-school teacher navigation', () => {
  it('records the base refusal and the legacy route branch used by direct attendance journeys', () => {
    const projection = ready(teacher);
    const legacyCandidates = teacherMenu(() => true).filter((item) => item.href !== CONFIGURED && item.href !== GRADE_ENTRY);
    expect(legacyCandidates).toHaveLength(9);
    expect(filterNavigation(legacyCandidates, projection, { bindings: before, nowMs: NOW }).items).toEqual([]);
    expect(routeAdmittedByGrant('/teacher/attendance', projection, before, NOW)).toBe(false);
    expect(routeAdmittedByGrant(CONFIGURED, projection, before, NOW)).toBe(false);
    expect(grantHomeRoute(projection, before, NOW)).toBeNull();
    expect(LEGACY_ROLES.teacher.routes.some((root) => capabilityRouteOwnsPath(root, CONFIGURED))).toBe(true);
    console.log('A3 baseline: teacher sidebar=[]; grant attendance=false; legacy teacher configured=true; grant home=null');
  });

  it('offers and filters the configured first-school entry without needing the unbound teacher home', () => {
    const projection = ready(teacher);
    expect(teacher).toHaveLength(7);
    const menu = teacherMenu((path) => routeAdmittedByGrant(path, projection, undefined, NOW));
    expect(menu.map((item) => item.href)).toEqual([CONFIGURED, GRADE_ENTRY]);
    expect(filterNavigation(menu, projection, { nowMs: NOW }).items.map((item) => item.href)).toEqual([CONFIGURED, GRADE_ENTRY]);
    expect(filterNavigation(teacherMenu(() => true), projection, { nowMs: NOW }).items.map((item) => item.href)).toEqual([CONFIGURED, GRADE_ENTRY]);
    expect(NAV_OPERATION_BINDINGS[CONFIGURED]).toBe(SESSION);
    expect(menu[0].operationId).toBe(SESSION);
    expect(routeAdmittedByGrant(CONFIGURED, projection, undefined, NOW)).toBe(true);
    console.log('A3 bound: /teacher/attendance/configured -> BP-ATTENDANCE-SESSION-001 -> attendance-configured-session.controller.ts:57');
  });

  it('hides and refuses the entry when its operation is missing, even with every other teacher grant', () => {
    const projection = ready(teacher.filter((id) => id !== SESSION));
    // Removing a different operation must not silently turn the one-operation
    // entry contract into an invented all-actions requirement.
    for (const omitted of teacher.filter((id) => id !== SESSION)) {
      const remaining = ready(teacher.filter((id) => id !== omitted));
      expect(routeAdmittedByGrant(CONFIGURED, remaining, undefined, NOW)).toBe(true);
    }
    expect(filterNavigation(teacherMenu(() => true), projection, { nowMs: NOW }).items.map((item) => item.href)).toEqual([GRADE_ENTRY]);
    expect(teacherMenu((path) => routeAdmittedByGrant(path, projection, undefined, NOW)).map((item) => item.href)).toEqual([GRADE_ENTRY]);
    expect(routeAdmittedByGrant(CONFIGURED, projection, undefined, NOW)).toBe(false);
    expect(grantHomeRoute(projection, undefined, NOW)).toBe(GRADE_ENTRY);
  });

  it('offers versioned grade entry and admits its deep link for the teacher draft operation', () => {
    const projection = ready(teacher);
    const menu = teacherMenu((path) => routeAdmittedByGrant(path, projection, undefined, NOW));
    const entry = menu.find((item) => item.href === GRADE_ENTRY);
    expect(entry?.label).toBe('Grade Entry');
    expect(entry?.operationId).toBe(DRAFT);
    expect(NAV_OPERATION_BINDINGS[GRADE_ENTRY]).toBe(DRAFT);
    expect(filterNavigation(menu, projection, { nowMs: NOW }).items.map((item) => item.href)).toEqual([CONFIGURED, GRADE_ENTRY]);
    expect(routeAdmittedByGrant(GRADE_ENTRY, projection, undefined, NOW)).toBe(true);
    for (const omitted of teacher.filter((id) => id !== DRAFT)) {
      expect(routeAdmittedByGrant(GRADE_ENTRY, ready(teacher.filter((id) => id !== omitted)), undefined, NOW)).toBe(true);
    }
    console.log('A3 grade bound: /grades/class-entry -> BP-GRADE-DRAFT-001 -> academic-publication-grades.controller.ts:60,83');
  });

  it('hides grade entry and refuses its deep link without draft even when submit remains granted', () => {
    const projection = ready(teacher.filter((id) => id !== DRAFT));
    expect(projection.status === 'ready' && projection.admitted.has('BP-GRADE-SUBMIT-001')).toBe(true);
    expect(filterNavigation(teacherMenu(() => true), projection, { nowMs: NOW }).items.map((item) => item.href)).toEqual([CONFIGURED]);
    expect(teacherMenu((path) => routeAdmittedByGrant(path, projection, undefined, NOW)).map((item) => item.href)).toEqual([CONFIGURED]);
    expect(routeAdmittedByGrant(GRADE_ENTRY, projection, undefined, NOW)).toBe(false);
    expect(grantHomeRoute(projection, undefined, NOW)).toBe(CONFIGURED);
    console.log('A3 grade refused: draft missing; submit retained; sidebar grade absent; deep link=false');
  });

  it('never binds scope-listed legacy screens or unrelated teacher modules to handlers they do not call', () => {
    for (const path of legacyUnbound) {
      expect(NAV_OPERATION_BINDINGS[path]).toBeUndefined();
      expect(routeAdmittedByGrant(path, ready(teacher), undefined, NOW)).toBe(false);
    }
    expect(NAV_OPERATION_BINDINGS['/teacher/grade-entry/:assessmentId']).toBeUndefined();
    console.log('A3 unbound: legacy attendance, assessments, grade-entry, home/dashboard and non-profile teacher modules remain refused');
  });

  it('preserves school administrator, finance officer and principal landing order; gives the teacher a real home', () => {
    const actors = [
      ['school administrator', grants('school_administrator'), '/admin/role-grants'],
      ['finance officer', grants('finance_preparer'), '/finance/collection/fee-drafts'],
      // Principal is an actor description: the catalogue has no separate principal role.
      ['principal', grants('school_administrator'), '/admin/role-grants'],
    ] as const;
    for (const [actor, ids, home] of actors) {
      expect(grantHomeRoute(ready(ids), before, NOW), actor).toBe(home);
      expect(grantHomeRoute(ready(ids), undefined, NOW), actor).toBe(home);
      expect(grantHomeRoute(ready([...ids, ...teacher]), undefined, NOW), actor).toBe(home);
    }
    expect(grantHomeRoute(ready(teacher), undefined, NOW)).toBe(CONFIGURED);
    console.log('A3 landing: administrator=/admin/role-grants; finance=/finance/collection/fee-drafts; principal=/admin/role-grants; teacher=/teacher/attendance/configured');
  });

  it('fails closed for loading and stale projections even when every teacher operation is present', () => {
    const candidates = teacherMenu(() => true);
    for (const projection of [{ status: 'loading' } as const, ready(teacher)]) {
      const nowMs = NOW + 1_000_000;
      expect(filterNavigation(candidates, projection, { nowMs }).items).toEqual([]);
      expect(routeAdmittedByGrant(CONFIGURED, projection, undefined, nowMs)).toBe(false);
      expect(routeAdmittedByGrant(GRADE_ENTRY, projection, undefined, nowMs)).toBe(false);
      expect(grantHomeRoute(projection, undefined, nowMs)).toBeNull();
    }
  });
});
