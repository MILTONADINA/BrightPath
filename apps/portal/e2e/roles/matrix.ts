import type { SchoolRefs, TenantKey, TestRole } from '../seed/accounts';
import { displayNameOf, teacherName } from '../seed/names';
import { foreignScopes, relativeLabel, SCOPE_LABEL, type Endpoint, type Kind } from './policy';
import { getData, getLocal } from './support';
import type { Account } from '../seed/accounts';
import { sql } from '../seed/seed-io';
import { readSessionSettingsSql, restoreSessionSettingsSql } from './restore';

/**
 * Backend endpoint matrix. `roles` is derived from the `@Roles(...)` decorator
 * on each controller handler (backend/src), NOT from observed responses; a role
 * outside `roles` must get 403 from the backend. `scopeRefused` lists roles that
 * pass `@Roles` but are refused inside the handler (tenant-wide scope helper).
 * Bodies are empty so a refused call that wrongly succeeded would fail
 * validation instead of writing data.
 *
 * `okStatus` 400/404 is what an AUTHORISED caller gets for an empty body or an
 * unknown id. Those entries prove the role gate (a refused role gets 403 instead)
 * and are titled that way; the success path of the same endpoints is asserted in
 * writes.spec.ts (valid body, 2xx, cleanup). OpenAPI documents 400 for POST /staff, /students, /classes and
 * /guardians/link, but not for POST /finance/invoices and not the 404 of
 * DELETE /students/:id: a backend documentation gap this test-only branch
 * cannot change.
 */
const A = (): { s1: SchoolRefs } => getData().tenants.A.schools;
const NO_SUCH_ID = '00000000-0000-4000-8000-000000000001';

export const ENDPOINTS: Endpoint[] = [
  { id: 'staff-list', method: 'GET', path: () => '/staff', roles: ['admin', 'principal'], okStatus: 200 },
  { id: 'staff-create', method: 'POST', path: () => '/staff', body: {}, roles: ['admin'], okStatus: 400 },
  { id: 'student-read', method: 'GET', path: () => `/students/${A().s1.studentId}`, roles: ['admin', 'teacher', 'parent'], okStatus: 200 },
  { id: 'student-list', method: 'GET', path: () => '/students', roles: ['admin', 'principal', 'finance', 'teacher'], okStatus: 200 },
  { id: 'student-create', method: 'POST', path: () => '/students', body: {}, roles: ['admin', 'teacher'], okStatus: 400 },
  { id: 'student-delete', method: 'DELETE', path: () => `/students/${NO_SUCH_ID}`, roles: ['admin'], okStatus: 404 },
  { id: 'class-list', method: 'GET', path: () => '/classes', roles: ['admin', 'principal', 'teacher'], okStatus: 200 },
  { id: 'class-create', method: 'POST', path: () => '/classes', body: {}, roles: ['admin', 'principal'], okStatus: 400 },
  { id: 'invoice-list', method: 'GET', path: () => '/finance/invoices', roles: ['admin', 'finance'], okStatus: 200 },
  { id: 'invoice-create', method: 'POST', path: () => '/finance/invoices', body: {}, roles: ['admin', 'finance'], okStatus: 400 },
  { id: 'overdue-fees', method: 'GET', path: () => '/finance/overdue-fees', roles: ['admin', 'finance', 'principal'], okStatus: 200 },
  // @Roles admits ADMIN, PRINCIPAL and OWNER, but the handler then calls
  // assertTenantWideOrganizationScope, which refuses the school-scoped admin and
  // principal. A valid body is sent so they are refused by that helper rather
  // than by validation. The owner call is a REAL tenant-wide write (local seed
  // tenant A only); `restore` puts the settings row back as it was.
  {
    id: 'session-settings', method: 'PATCH', path: () => '/auth/session-settings',
    body: { session_timeout_minutes: 480 },
    restore: () => {
      const local = getLocal();
      const tenantId = getData().tenants.A.id;
      const before = sql(local, readSessionSettingsSql(tenantId))[0]?.[0];
      return () => { sql(local, restoreSessionSettingsSql(tenantId, before)); };
    },
    roles: ['admin', 'principal', 'owner'], scopeRefused: ['admin', 'principal'], okStatus: 200,
  },
  { id: 'guardian-link', method: 'POST', path: () => '/guardians/link', body: {}, roles: ['admin', 'principal'], okStatus: 400 },
];

export type Foreign = { id: string; label: string; pinLabel: string; marker: string; tenant: TenantKey };

const refsOf = (tenant: TenantKey, school: 's1' | 's2'): SchoolRefs => getData().tenants[tenant].schools[school];

/** Ids of resources a school-1 caller of `callerTenant` must never reach. */
export function foreignResources(kind: Kind, callerTenant: TenantKey): Foreign[] {
  return foreignScopes(callerTenant).map((scope) => {
    const s = refsOf(scope.tenant, scope.school);
    const id = { student: s.studentId, class: s.classId, school: s.orgId, invoice: s.invoiceId }[kind];
    const marker = kind === 'student' ? s.admissionNumber : kind === 'invoice' ? s.invoiceNumber : id;
    return { id, label: SCOPE_LABEL(scope), pinLabel: relativeLabel(scope, callerTenant), marker, tenant: scope.tenant };
  });
}

export const ISOLATION_TARGETS: { kind: Kind; path: (id: string) => string }[] = [
  { kind: 'student', path: (id) => `/students/${id}` },
  { kind: 'class', path: (id) => `/classes/${id}` },
  { kind: 'school', path: (id) => `/organization/schools/${id}/basic` },
  { kind: 'invoice', path: (id) => `/finance/invoices/${id}` },
];

export type OwnMarkers = { all: string[]; any: string[] };

/**
 * What the list a school-1 caller of `callerTenant` reads MUST carry: every
 * `all` string and at least one `any` string. Without it, an empty list (or a
 * failing filter) would pass the no-leak check. Students and classes carry BOTH
 * records of the caller's school, so a list that returns one record, or drops
 * a same-school sibling, fails. A teacher teaches only the primary class, so its
 * class list is expected to carry that one. Staff lists carry the school-1
 * teacher the seed provisioned through POST /staff: BOTH its email and its name.
 */
export function ownMarkers(callerTenant: TenantKey, listPath: (typeof LIST_LEAK_ENDPOINTS)[number], role: TestRole): OwnMarkers {
  const own = refsOf(callerTenant, 's1');
  if (listPath === '/students') return { all: [own.admissionNumber, own.siblingAdmissionNumber], any: [] };
  if (listPath === '/classes') return { all: role === 'teacher' ? [own.classId] : [own.classId, own.siblingClassId], any: [] };
  if (listPath === '/finance/invoices') return { all: [own.invoiceNumber], any: [] };
  const teacher: Account | undefined = getData().accounts.find((a) => a.tenant === callerTenant && a.role === 'teacher');
  if (!teacher) throw new Error(`No seeded teacher for tenant ${callerTenant}.`);
  return { all: [teacher.email, teacherName(callerTenant)], any: [] };
}

/** Cross-scope writes; suite.ts sends ISOLATION_PATCH_BODY (a real field change) and reads the record back. */
export const ISOLATION_WRITES: { kind: Exclude<Kind, 'school'>; path: (id: string) => string }[] = [
  { kind: 'student', path: (id) => `/students/${id}` },
  { kind: 'class', path: (id) => `/classes/${id}` },
  { kind: 'invoice', path: (id) => `/finance/invoices/${id}` },
];

/** List endpoints must not carry foreign rows. */
export const LIST_LEAK_ENDPOINTS = ['/students', '/classes', '/staff', '/finance/invoices'] as const;

/**
 * Strings that must never appear in a list a school-1 caller of `callerTenant`
 * reads: foreign school records, the other tenant's id, and the ids/emails/display names of
 * every account that is not in the caller's own school (staff leaks carry
 * these, not admission numbers).
 */
export function leakMarkers(callerTenant: TenantKey): string[] {
  const data = getData();
  const other: TenantKey = callerTenant === 'A' ? 'B' : 'A';
  const schoolMarkers = (s: SchoolRefs): string[] => [
    s.admissionNumber, s.classId, s.studentId, s.orgId,
    s.siblingAdmissionNumber, s.siblingClassId, s.siblingStudentId, s.invoiceId, s.invoiceNumber,
  ];
  const markers = [
    ...schoolMarkers(refsOf(callerTenant, 's2')),
    ...schoolMarkers(refsOf(other, 's1')),
    ...schoolMarkers(refsOf(other, 's2')),
    data.tenants[other].id,
  ];
  return [...markers, ...foreignAccountMarkers(data.accounts, callerTenant)];
}

/** Email, id and display name of every account outside the caller's own school (other tenant, or school 2 of its own). */
export function foreignAccountMarkers(accounts: Account[], callerTenant: TenantKey): string[] {
  const other: TenantKey = callerTenant === 'A' ? 'B' : 'A';
  return accounts
    .filter((a) => a.tenant === other || (a.tenant === callerTenant && a.school === 's2'))
    .flatMap((a) => [a.email, a.userId, displayNameOf(a.role, a.tenant)]);
}
