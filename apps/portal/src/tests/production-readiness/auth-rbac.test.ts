/**
 * Production Readiness — Auth & RBAC
 *
 * WHAT USED TO BE IN THIS FILE, AND WHY IT IS GONE
 *
 * Every test here talked to `@/integrations/supabase/client`, which each portal
 * suite replaces with a mock (src/tests/setup/setup-tests.ts:800). Nothing in
 * this file ever reached a database, an API, or a line of portal code:
 *
 *   - "Auth Handshake" (4 tests) asserted the mock's own `signInWithPassword`
 *     branch table (setup-tests.ts:1096) — the wrong-password list is hardcoded
 *     there, so "should reject login with invalid password" was checking that a
 *     fixture contains the string it was written to contain.
 *   - "prevent teacher from accessing finance data" / "prevent students from
 *     accessing staff data" asserted `expect(data).toEqual([])`. The mock query
 *     builder resolves `[]` for every table it does not model, so "access was
 *     denied" and "the mock has no rows" are the same observation. The tests
 *     would have passed identically with RLS switched off.
 *   - "allow parent to view only their linked children" declared `mockProfile`,
 *     `mockRoles` and an empty `mockStudents` three lines above asserting their
 *     contents. Zero product code involved.
 *   - "Stage 6: Multi-Tenancy Isolation" derived both tenant ids from the mock's
 *     profile fixture, then asserted they differ; its student-leakage checks sat
 *     behind `if (rows.length > 0)` over an always-empty array.
 *   - "Session Management" and "Error Codes" asserted the mock's session object
 *     and its hardcoded error message.
 *   - "should not expose PII in error messages" ran inside `if (error)`; the
 *     mock returns `error: null`, so the body never executed.
 *
 * WHERE THOSE INVARIANTS ARE ACTUALLY ENFORCED
 *
 *   - Authentication: backend/src/auth/supabase.guard.ts:11 (JWT required on
 *     every non-@Public route; a present-but-invalid token is rejected rather
 *     than downgraded to anonymous). Portal-side session/token handling has real
 *     unit coverage in src/tests/lib/auth/authService.test.ts and
 *     src/tests/contexts/useSessionManager.test.ts.
 *   - Role authorisation: backend/src/auth/roles.guard.ts:40, fail-closed at
 *     roles.guard.ts:64-88 — a route with no @Roles() and no @Public/@SkipRoles
 *     is denied rather than falling through to any authenticated user.
 *   - Tenant isolation: the backend Prisma client connects as service_role and
 *     BYPASSES RLS, so the explicit `tenant_id` in every backend WHERE clause is
 *     the enforcing layer (CLAUDE.md, "Recurring correctness invariants"), with
 *     Postgres RLS behind it as the last line. Neither is observable from jsdom.
 *
 * WHAT A PORTAL UNIT TEST CAN HONESTLY PROVE — and what is below
 *
 * The portal owns two halves of the guarantee, and both are checked here
 * against real code rather than a mock: (1) the role/permission table and the
 * role-change gate the portal actually ships, imported and called with
 * controlled inputs; (2) that no portal source file reaches for a privileged
 * Supabase auth API, scanned off disk.
 */

import { describe, it, expect } from 'vitest';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import {
  ROLES,
  getRoleDefinition,
  getRolePermissions,
  canAssignRole,
  getAssignableRoles,
  getManageableRoles,
  type Role,
} from '@/lib/rbac/roles';
import { PERMISSIONS, hasAnyPermission, type Permission } from '@/lib/rbac/permissions';
import { ROLE_HIERARCHY } from '@/lib/rbac-constants';
import {
  canActorManageRole,
  canonicalRoleNames,
} from '@/components/admin/edit-user-role-policy';

const ALL_ROLES = Object.values(ROLES) as Role[];

/**
 * Permissions that move money, alter staff records, administer user accounts or
 * reconfigure the platform. Deliberately excludes the read-only pairs a parent
 * legitimately holds (fees.view, payments.view, payments.create) — the line is
 * "can change privileged state", not "can see a number".
 */
const PRIVILEGED_PERMISSIONS: Permission[] = [
  PERMISSIONS.FEES_CREATE,
  PERMISSIONS.FEES_UPDATE,
  PERMISSIONS.FEES_DELETE,
  PERMISSIONS.FEES_MANAGE,
  PERMISSIONS.PAYMENTS_UPDATE,
  PERMISSIONS.PAYMENTS_MANAGE,
  PERMISSIONS.STAFF_VIEW,
  PERMISSIONS.STAFF_CREATE,
  PERMISSIONS.STAFF_UPDATE,
  PERMISSIONS.STAFF_DELETE,
  PERMISSIONS.STAFF_MANAGE,
  PERMISSIONS.USERS_CREATE,
  PERMISSIONS.USERS_UPDATE,
  PERMISSIONS.USERS_DELETE,
  PERMISSIONS.USERS_MANAGE,
  PERMISSIONS.SETTINGS_MANAGE,
  PERMISSIONS.AUDIT_VIEW,
  PERMISSIONS.SYSTEM_MANAGE,
];

/**
 * In lib/rbac/roles.ts a LOWER level number means HIGHER authority. Level 35 is
 * the administrative tier (admin, bursar, finance, exam_officer and the
 * registrar-alike roles). 40 is the first level with no administrative remit at
 * all: class teachers, subject teachers, lecturers, instructors, support staff,
 * parents and students. Nothing at or below that line may hold a privileged
 * permission.
 *
 * A new administrative role added at level >= 40 will trip this test. That is
 * intentional — it should be given a level that matches its authority.
 */
const NON_ADMINISTRATIVE_LEVEL = 40;

describe('Production Readiness: RBAC policy (real role table)', () => {
  it('never lets a role assign one of equal or higher authority', () => {
    // canAssignRole short-circuits the level comparison whenever the target
    // declares an `assignableBy` list (lib/rbac/roles.ts:1384-1396), so an
    // explicit list is the one place a privilege escalation can be introduced
    // without touching any comparison logic. Check every ordered pair.
    const escalations: string[] = [];
    let allowedPairs = 0;

    for (const manager of ALL_ROLES) {
      for (const target of ALL_ROLES) {
        if (!canAssignRole(manager, target)) continue;
        allowedPairs += 1;

        const managerLevel = getRoleDefinition(manager)?.level;
        const targetLevel = getRoleDefinition(target)?.level;
        if (managerLevel === undefined || targetLevel === undefined) {
          escalations.push(`${manager} -> ${target} (missing role definition)`);
          continue;
        }
        if (managerLevel >= targetLevel) {
          escalations.push(
            `${manager}(level ${managerLevel}) -> ${target}(level ${targetLevel})`,
          );
        }
      }
    }

    // Vacuity guards: an empty role table, or a canAssignRole that always
    // returned false, would otherwise satisfy the assertion below trivially.
    expect(ALL_ROLES.length).toBeGreaterThan(50);
    expect(allowedPairs).toBeGreaterThan(100);

    expect(escalations).toEqual([]);
  });

  it('keeps money, staff, user-admin and system permissions out of every non-administrative role', () => {
    const nonAdministrative = ALL_ROLES.filter(
      (role) => (getRoleDefinition(role)?.level ?? -1) >= NON_ADMINISTRATIVE_LEVEL,
    );

    // Vacuity guards. The last one proves the check discriminates: these
    // permission strings must actually be reachable, or "nobody holds them" is
    // a statement about a typo rather than about policy.
    expect(nonAdministrative.length).toBeGreaterThan(20);
    expect(nonAdministrative).toContain(ROLES.TEACHER as Role);
    expect(nonAdministrative).toContain(ROLES.PARENT as Role);
    expect(nonAdministrative).toContain(ROLES.STUDENT as Role);
    expect(
      hasAnyPermission(getRolePermissions(ROLES.OWNER as Role), PRIVILEGED_PERMISSIONS),
    ).toBe(true);

    // hasAnyPermission runs the real permissionImplies, so granting a
    // non-administrative role `staff.manage` is caught via its implication of
    // `staff.view` even though only the coarse grant was added.
    const offenders = nonAdministrative
      .filter((role) =>
        hasAnyPermission(getRolePermissions(role), PRIVILEGED_PERMISSIONS),
      )
      .map((role) => {
        const held = (getRolePermissions(role) as string[]).filter((p) =>
          (PRIVILEGED_PERMISSIONS as string[]).includes(p),
        );
        return `${role}: ${held.join(', ')}`;
      });

    expect(offenders).toEqual([]);
  });

  it('grants nothing to a role string it does not recognise', () => {
    // A role that arrives from the database but is absent from the table must
    // fail closed in every direction: it holds no permission, can assign
    // nothing, can manage nothing, and cannot be assigned by a real role via
    // the level fallback.
    const unknown = 'chief_wizard' as Role;

    expect(getRoleDefinition(unknown)).toBeUndefined();
    expect(getRolePermissions(unknown)).toEqual([]);
    expect(getAssignableRoles(unknown)).toEqual([]);
    expect(getManageableRoles(unknown)).toEqual([]);
    expect(canAssignRole(unknown, ROLES.STUDENT as Role)).toBe(false);
    expect(canAssignRole(ROLES.PRINCIPAL as Role, unknown)).toBe(false);
    expect(
      hasAnyPermission(getRolePermissions(unknown), PRIVILEGED_PERMISSIONS),
    ).toBe(false);

    // Same helpers, real role, for contrast — proves the assertions above are
    // not passing because everything returns empty.
    expect(getRolePermissions(ROLES.PRINCIPAL as Role).length).toBeGreaterThan(0);
    expect(getAssignableRoles(ROLES.PRINCIPAL as Role).length).toBeGreaterThan(0);
  });
});

/**
 * canActorManageRole is the gate EditUserRoleDialog.tsx:257-259 uses to decide
 * which role checkboxes an admin may tick. It is the portal's own privilege
 * boundary on role assignment — the backend re-checks, but a hole here is a hole
 * users can see and click.
 */
describe('Production Readiness: role-change gate the portal ships', () => {
  const HIERARCHY_ROLES = Object.keys(ROLE_HIERARCHY);

  it('lets nobody but a platform admin hand out platform roles', () => {
    expect(HIERARCHY_ROLES.length).toBeGreaterThan(30);

    for (const platformRole of ['platform_admin', 'vendor']) {
      const wrongfullyAllowed = HIERARCHY_ROLES.filter(
        (actor) =>
          actor !== 'platform_admin' &&
          canActorManageRole([{ role: actor }], platformRole),
      );
      expect(wrongfullyAllowed).toEqual([]);
    }

    // Discriminating check: the gate is not simply refusing everything.
    expect(canActorManageRole([{ role: 'platform_admin' }], 'vendor')).toBe(true);
    expect(canActorManageRole([{ role: 'platform_admin' }], 'platform_admin')).toBe(true);
  });

  it('lets only an owner hand out governance roles', () => {
    for (const governanceRole of ['owner', 'org_admin']) {
      const allowed = HIERARCHY_ROLES.filter((actor) =>
        canActorManageRole([{ role: actor }], governanceRole),
      );
      // canonicalRoleNames aliases school_owner -> owner before the check, so
      // both spellings are the same actor.
      expect(allowed.sort()).toEqual(['owner', 'platform_admin', 'school_owner']);
    }

    expect(canonicalRoleNames([{ role: 'school_owner' }])).toEqual(['owner']);
  });

  it('stops a teacher promoting anyone into an administrative role', () => {
    const administrativeTargets = [
      'principal',
      'deputy_principal',
      'director_of_studies',
      'admin',
      'school_admin',
      'bursar',
      'finance',
      'exam_officer',
      'hod',
      'registrar',
    ];

    for (const actor of ['teacher', 'class_teacher', 'lecturer', 'instructor']) {
      for (const target of administrativeTargets) {
        expect(
          canActorManageRole([{ role: actor }], target),
          `${actor} must not be able to assign ${target}`,
        ).toBe(false);
      }
    }

    // The same actor CAN still be offered peers and below, so the refusals
    // above are about authority and not about the gate being inert.
    expect(canActorManageRole([{ role: 'teacher' }], 'student')).toBe(true);
    expect(canActorManageRole([{ role: 'principal' }], 'teacher')).toBe(true);
  });

  it('manages nothing when the actor has no recognised role', () => {
    expect(canActorManageRole([], 'student')).toBe(false);
    expect(canActorManageRole([{ role: 'chief_wizard' }], 'student')).toBe(false);
    expect(canActorManageRole([{ role: '' }], 'student')).toBe(false);
    expect(canActorManageRole([{}], 'student')).toBe(false);
    // Unknown TARGET is refused too — an unmapped role must not be assignable.
    expect(canActorManageRole([{ role: 'principal' }], 'chief_wizard')).toBe(false);
  });
});

/**
 * apps/portal/src on disk. `import.meta.url` is not a file: URL under Vite's
 * transform, so the root is derived from the working directory — apps/portal
 * when vitest runs from the package, the repo root when invoked from there.
 * Mirrors the scan in performance-security.test.ts.
 */
function resolvePortalSrc(): string {
  const fromPackage = path.resolve(process.cwd(), 'src');
  const fromRepoRoot = path.resolve(process.cwd(), 'apps/portal/src');
  return existsSync(fromPackage) ? fromPackage : fromRepoRoot;
}
const PORTAL_SRC = resolvePortalSrc();

const SKIPPED_DIR_NAMES = new Set(['tests', 'node_modules', '__snapshots__']);

function collectPortalSourceFiles(dir: string, acc: string[] = []): string[] {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (!SKIPPED_DIR_NAMES.has(entry.name)) collectPortalSourceFiles(full, acc);
      continue;
    }
    if (!/\.tsx?$/.test(entry.name)) continue;
    if (/\.(test|spec)\.tsx?$/.test(entry.name)) continue;
    acc.push(full);
  }
  return acc;
}

function stripComments(source: string): string {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|[^:])\/\/[^\n]*/g, '$1');
}

/**
 * `supabase.auth.admin.*` is the GoTrue service-role API: create user, delete
 * user, change another user's password, list every user in the project. It only
 * functions with a service_role key, so any portal call site either ships that
 * key to the browser or is dead code pretending to be a security control.
 * Either way it must not exist in portal source.
 */
const ADMIN_AUTH_API = /\bauth\s*\.\s*admin\b/;
const SERVICE_ROLE_KEY = /service[_-]?role/i;

describe('Production Readiness: portal never reaches for privileged auth APIs', () => {
  it('has no service-role auth usage anywhere in portal source', () => {
    const files = collectPortalSourceFiles(PORTAL_SRC);

    // Vacuity guard: a wrong root or an over-eager skip list would make this
    // pass by scanning nothing.
    expect(files.length).toBeGreaterThan(500);

    const violations: string[] = [];
    for (const file of files) {
      const lines = stripComments(readFileSync(file, 'utf8')).split('\n');
      lines.forEach((line, index) => {
        if (!ADMIN_AUTH_API.test(line) && !SERVICE_ROLE_KEY.test(line)) return;
        violations.push(`${path.relative(PORTAL_SRC, file)}:${index + 1}: ${line.trim()}`);
      });
    }

    expect(violations).toEqual([]);
  });
});
