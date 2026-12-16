import { mkdtempSync } from './test-temp-root.mjs';
import assert from 'node:assert/strict';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import test from 'node:test';

import {
  backendGrants,
  baselineProblems,
  edgeAliasGates,
  FLOORS,
  missingAliases,
  readRoleUniverse,
  selftest,
  unreachableRoles,
} from './check-role-reachability.mjs';

const ROLES = `
export const APP_ROLES = {
  PLATFORM_ADMIN: 'platform_admin',
  OWNER: 'owner',
  ADMIN: 'admin',
  SCHOOL_ADMIN: 'school_admin',
  BURSAR: 'bursar',
  UNIVERSITY_BURSAR: 'university_bursar',
  TEACHER: 'teacher',
  CLASS_TEACHER: 'class_teacher',
  INSTRUCTOR: 'instructor',
  MATRON: 'matron',
  PARENT: 'parent',
} as const;
export const ROLE_ALIASES: Record<string, string> = {
  school_admin: APP_ROLES.ADMIN,
  university_bursar: APP_ROLES.BURSAR,
};
export const ROLE_IMPLICATIONS = { [APP_ROLES.CLASS_TEACHER]: [APP_ROLES.TEACHER] };
const NON_STAFF_ROLES: ReadonlySet<string> = new Set([
  APP_ROLES.PLATFORM_ADMIN,
  APP_ROLES.OWNER,
  APP_ROLES.PARENT,
]);
export function getAllRoles() { return Object.values(APP_ROLES); }
export function getStaffRoles() { return getAllRoles().filter((role) => !NON_STAFF_ROLES.has(role)); }
`;

const CAPS = `
import { APP_ROLES, type AppRole } from '../auth/app-roles';
const ADMINISTRATORS: readonly AppRole[] = [APP_ROLES.ADMIN, APP_ROLES.SCHOOL_ADMIN];
export const GRANTS = {
  'read': ADMINISTRATORS,
  'write': [...ADMINISTRATORS, APP_ROLES.BURSAR],
};
export function rolesFor(capability: string): AppRole[] {
  const roles = (GRANTS as Record<string, readonly AppRole[]>)[capability];
  return roles ? [...roles] : [];
}
`;

const DECORATOR = `
import { APP_ROLES } from './app-roles';
export const UserRole = APP_ROLES;
export const Roles = (..._roles: string[]): MethodDecorator => () => undefined;
`;

const CONTROLLER = `
import { Roles, UserRole } from '../auth/roles.decorator';
import { rolesFor } from '../caps/grants';
export class AController {
  @Roles(UserRole.TEACHER, UserRole.INSTRUCTOR, 'bursar')
  read() {}
  @Roles(...rolesFor('read'))
  list() {}
}
`;

function fixture(files) {
  const root = mkdtempSync(join(process.env.TMPDIR ?? '/tmp', 'role-reachability-test-'));
  for (const [path, content] of Object.entries(files)) {
    const target = join(root, path);
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, content);
  }
  const backend = join(root, 'backend/src');
  const floors = { backendFiles: 1, controllers: 1, edgeFiles: 1 };
  return { root, backend, floors, done: () => rmSync(root, { recursive: true, force: true }) };
}

const BASE = {
  'backend/src/auth/app-roles.ts': ROLES,
  'backend/src/auth/roles.decorator.ts': DECORATOR,
  'backend/src/caps/grants.ts': CAPS,
  'backend/src/a/a.controller.ts': CONTROLLER,
};

const evaluate = (tree) => {
  const roots = [tree.backend];
  const universe = readRoleUniverse(join(tree.backend, 'auth/app-roles.ts'), roots);
  const backend = backendGrants(tree.backend, universe, roots, tree.floors, tree.root);
  return { universe, backend, unreachable: unreachableRoles(backend.grants, universe) };
};

test('inline selftest passes', () => {
  assert.deepEqual(selftest(), []);
});

test('role constants, literals and capability maps resolve to grants', () => {
  const tree = fixture(BASE);
  try {
    const { universe, backend, unreachable } = evaluate(tree);
    assert.equal(universe.all.length, 11);
    // school_admin normalises to admin, university_bursar to bursar, and
    // class_teacher reaches the teacher grant through its implication.
    assert.deepEqual(unreachable, ['matron']);
    assert.equal(backend.unresolved.length, 0);
    assert.ok(backend.grants.has('bursar'));
  } finally {
    tree.done();
  }
});

test('a role granted only through an alias still counts as reachable', () => {
  const tree = fixture({
    ...BASE,
    'backend/src/a/a.controller.ts': `
import { Roles } from '../auth/roles.decorator';
export class AController {
  @Roles('school_admin', 'university_bursar', 'teacher', 'instructor', 'matron')
  read() {}
}`,
  });
  try {
    const { unreachable } = evaluate(tree);
    assert.deepEqual(unreachable, []);
  } finally {
    tree.done();
  }
});

test('a decorator argument the resolver cannot read is reported, never skipped', () => {
  const tree = fixture({
    ...BASE,
    'backend/src/a/a.controller.ts': `
import { Roles } from '../auth/roles.decorator';
export class AController {
  @Roles(...rolesFor(runtimeCapability()))
  read() {}
}`,
  });
  try {
    const { backend } = evaluate(tree);
    assert.equal(backend.unresolved.length, 1);
    assert.match(backend.unresolved[0].argument, /runtimeCapability/);
  } finally {
    tree.done();
  }
});

test('the controller floor fails a tree that lost its controllers', () => {
  const tree = fixture(BASE);
  try {
    const roots = [tree.backend];
    const universe = readRoleUniverse(join(tree.backend, 'auth/app-roles.ts'), roots);
    assert.throws(() => backendGrants(tree.backend, universe, roots, FLOORS), /floor/);
  } finally {
    tree.done();
  }
});

test('a raw Edge role set missing an alias is a finding; a normalised one is not', () => {
  const tree = fixture({
    ...BASE,
    'supabase/functions/raw/index.ts': `
const FINANCE = ['admin', 'bursar'];
export const gate = (rows: { role: string }[]) => rows.some((row) => FINANCE.includes(row.role));
`,
    'supabase/functions/normalised/index.ts': `
import { normalizeRole } from '../_shared/invitation-roles.ts';
const FINANCE = new Set(['admin', 'bursar'].map((role) => normalizeRole(role)));
export const gate = (rows: { role: string }[]) => rows.some((row) => FINANCE.has(normalizeRole(row.role)));
`,
  });
  try {
    const universe = readRoleUniverse(join(tree.backend, 'auth/app-roles.ts'), [tree.backend]);
    const edge = edgeAliasGates(join(tree.root, 'supabase/functions'), universe, tree.floors, tree.root);
    assert.deepEqual(
      edge.findings.map((finding) => `${finding.file}|${finding.set}`),
      ['supabase/functions/raw/index.ts|FINANCE'],
    );
    assert.deepEqual(edge.findings[0].missing, ['school_admin', 'university_bursar']);
  } finally {
    tree.done();
  }
});

test('missingAliases reports the alias spellings the canonical set omits', () => {
  const tree = fixture(BASE);
  try {
    const universe = readRoleUniverse(join(tree.backend, 'auth/app-roles.ts'), [tree.backend]);
    assert.deepEqual(missingAliases(['admin', 'bursar'], universe), ['school_admin', 'university_bursar']);
    assert.deepEqual(missingAliases(['admin', 'school_admin', 'bursar', 'university_bursar'], universe), []);
  } finally {
    tree.done();
  }
});

test('the baseline accepts exactly what it records and nothing else', () => {
  const finding = { file: 'supabase/functions/raw/index.ts', set: 'FINANCE', missing: ['school_admin'] };
  assert.equal(baselineProblems([finding], { edge: [finding], ceiling: 1 }).length, 0);
  assert.ok(baselineProblems([finding], { edge: [], ceiling: 1 }).length > 0, 'unrecorded finding accepted');
  assert.ok(baselineProblems([], { edge: [finding], ceiling: 1 }).length > 0, 'stale entry accepted');
  assert.ok(baselineProblems([finding], { edge: [finding], ceiling: 0 }).length > 0, 'ceiling did not bind');
  assert.ok(
    baselineProblems([{ ...finding, missing: ['school_admin', 'university_bursar'] }], { edge: [finding], ceiling: 1 })
      .length > 0,
    'a changed alias set was accepted',
  );
});
