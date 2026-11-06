import { existsSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { requireUuid } from './sql-literal';

/**
 * Roles covered by the per-role suite. `seeder` is infrastructure only (a
 * tenant-wide admin for tenant-wide setup data; `seeder2` is an admin of
 * school 2 used to create school-2 data); neither has a spec.
 */
export const TEST_ROLES = [
  'owner',
  'admin',
  'principal',
  'finance',
  'teacher',
  'parent',
  'student',
] as const;
export type TestRole = (typeof TEST_ROLES)[number];
export type TenantKey = 'A' | 'B';
export type SchoolKey = 's1' | 's2';

export type Account = {
  key: string;
  role: TestRole | 'seeder' | 'seeder2';
  tenant: TenantKey;
  school: SchoolKey | null;
  email: string;
  password: string;
  userId: string;
};

/** An account whose Auth user does not exist yet: it has no id to misuse. */
export type NewAccount = Omit<Account, 'userId'>;

/** The only way to obtain an Account: the id must be a real UUID, never ''. */
export function bindAccount(account: NewAccount, userId: string): Account {
  return { ...account, userId: requireUuid(`user id of ${account.key}`, userId) };
}

export type SchoolRefs = {
  orgId: string;
  schoolId: string;
  classId: string;
  studentId: string;
  admissionNumber: string;
  gradeLevelId: string;
  /** Second class and student of the SAME school, so an own-school record differs from a foreign one. */
  siblingClassId: string;
  siblingStudentId: string;
  siblingAdmissionNumber: string;
  /** Invoice of the primary student, created through POST /finance/invoices. */
  invoiceId: string;
  invoiceNumber: string;
};

export type TenantRefs = {
  id: string;
  rootOrgId: string;
  academicYearId: string;
  schools: Record<SchoolKey, SchoolRefs>;
};

export type AccountsFile = {
  generatedAt: string;
  accounts: Account[];
  tenants: Record<TenantKey, TenantRefs>;
};

/**
 * Inert stand-in for `playwright test --list`, which only enumerates tests and
 * must work without the stack or a seeded file (a stale file from an earlier
 * seed would otherwise stop the listing). Never used when tests run.
 */
export function listOnlyAccounts(): AccountsFile {
  const id = (n: number): string => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
  const school = (base: number): SchoolRefs => ({
    orgId: id(base), schoolId: id(base + 1), classId: id(base + 2), studentId: id(base + 3), admissionNumber: `list-only-${base}`,
    gradeLevelId: id(base + 4), siblingClassId: id(base + 5), siblingStudentId: id(base + 6),
    siblingAdmissionNumber: `list-only-${base}-2`, invoiceId: id(base + 7), invoiceNumber: `list-only-inv-${base}`,
  });
  const tenant = (n: number, base: number): TenantRefs => ({
    id: id(n), rootOrgId: id(n + 1), academicYearId: id(n + 2), schools: { s1: school(base), s2: school(base + 10) },
  });
  const roles: Account['role'][] = ['owner', 'seeder', 'seeder2', 'admin', 'principal', 'finance', 'teacher', 'parent', 'student'];
  const accounts = (['A', 'B'] as const).flatMap((t, ti) => roles.map((role, ri): Account => ({
    key: `${t}.${role}`, role, tenant: t, school: null, email: `list-only.${role}.${t}@e2e.brightpath.test`, password: 'list-only',
    userId: id(900 + ti * 20 + ri),
  })));
  return { generatedAt: 'list-only', accounts, tenants: { A: tenant(1, 100), B: tenant(4, 200) } };
}

/** Gitignored: holds generated test passwords for the LOCAL stack only. */
export const ACCOUNTS_PATH = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../.accounts.local.json');

export function readAccounts(): AccountsFile {
  if (!existsSync(ACCOUNTS_PATH)) {
    throw new Error('e2e/.accounts.local.json is missing; run `pnpm run e2e:roles` (seeds first).');
  }
  return parseAccounts(readFileSync(ACCOUNTS_PATH, 'utf8'));
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const nonEmpty = (label: string, v: unknown): string => {
  if (typeof v !== 'string' || v === '') throw new Error(`${label} is missing or empty.`);
  return v;
};

/**
 * A stale or hand-edited file must fail loudly: an empty id would make every
 * `text.includes(id)` leak check pass vacuously. Every id is a UUID, the two
 * tenants differ, and each tenant has both schools with distinct ids.
 */
export function parseAccounts(raw: string): AccountsFile {
  let json: unknown;
  try { json = JSON.parse(raw); } catch { throw new Error('e2e/.accounts.local.json is not valid JSON; re-run the seed.'); }
  assertAccountsFile(json);
  return json;
}

function assertAccountsFile(json: unknown): asserts json is AccountsFile {
  if (!isObject(json) || !Array.isArray(json.accounts) || !isObject(json.tenants)) {
    throw new Error('e2e/.accounts.local.json has an unexpected shape; re-run the seed.');
  }
  for (const a of json.accounts) {
    if (!isObject(a)) throw new Error('An account entry is not an object.');
    const key = nonEmpty('account key', a.key);
    requireUuid(`user id of ${key}`, a.userId as string);
    nonEmpty(`email of ${key}`, a.email);
    nonEmpty(`password of ${key}`, a.password);
  }
  const tenantIds: string[] = [];
  const scopeIds: string[] = [];
  for (const t of ['A', 'B'] as const) {
    const tenant = json.tenants[t];
    if (!isObject(tenant) || !isObject(tenant.schools)) throw new Error(`Tenant ${t} is missing.`);
    tenantIds.push(requireUuid(`tenant ${t} id`, tenant.id as string));
    requireUuid(`tenant ${t} root organization id`, tenant.rootOrgId as string);
    requireUuid(`tenant ${t} academic year id`, tenant.academicYearId as string);
    for (const s of ['s1', 's2'] as const) {
      const school = tenant.schools[s];
      if (!isObject(school)) throw new Error(`Tenant ${t} school ${s} is missing.`);
      requireUuid(`tenant ${t} ${s} gradeLevelId`, school.gradeLevelId as string);
      nonEmpty(`tenant ${t} ${s} admission number`, school.admissionNumber);
      nonEmpty(`tenant ${t} ${s} sibling admission number`, school.siblingAdmissionNumber);
      nonEmpty(`tenant ${t} ${s} invoice number`, school.invoiceNumber);
      for (const field of ['orgId', 'schoolId', 'classId', 'studentId', 'siblingClassId', 'siblingStudentId', 'invoiceId']) {
        scopeIds.push(requireUuid(`tenant ${t} ${s} ${field}`, school[field] as string));
      }
    }
  }
  if (tenantIds[0] === tenantIds[1]) throw new Error('Tenants A and B have the same id; the isolation tests would prove nothing.');
  if (new Set(scopeIds).size !== scopeIds.length) throw new Error('Two seeded schools share a record id; re-run the seed.');
}

/**
 * The secrets are written to a NEW file created with mode 0600 and renamed over
 * the target, so they are never readable by others, not even between create and
 * chmod, and a looser file left over from an earlier run is replaced.
 */
export function writeSecretFile(target: string, content: string): void {
  const staging = `${target}.${process.pid}.tmp`;
  writeFileSync(staging, content, { mode: 0o600, flag: 'wx' });
  renameSync(staging, target);
}

/**
 * Removes the credentials file. The seed resets passwords as it goes, so a run
 * that fails half-way would leave the previous file holding passwords that no
 * longer work: it is removed first, and only a completed run writes a new one.
 */
export function clearAccounts(target: string = ACCOUNTS_PATH): void {
  rmSync(target, { force: true });
}

export function writeAccounts(file: AccountsFile, target: string = ACCOUNTS_PATH): void {
  for (const a of file.accounts) requireUuid(`user id of ${a.key}`, a.userId);
  writeSecretFile(target, JSON.stringify(file, null, 2));
}

export function accountFor(file: AccountsFile, tenant: TenantKey, role: TestRole | 'seeder' | 'seeder2'): Account {
  const found = file.accounts.find((a) => a.tenant === tenant && a.role === role);
  if (!found) throw new Error(`No seeded ${role} account for tenant ${tenant}.`);
  return found;
}
