import { TEST_ROLES, type SchoolKey, type TenantKey, type TestRole } from '../seed/accounts';

/**
 * Pure expectation rules for the per-role suite (no I/O, so policy.check.ts can
 * prove them). The matrix owns WHAT is called; this file owns what outcome the
 * contract demands, and for which reason.
 */
export const TENANT_WIDE_ROLES: readonly TestRole[] = ['owner'];

export type Endpoint = {
  id: string;
  method: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  path: () => string;
  /** Body sent for both refused and permitted calls (empty bodies are rejected, so nothing is written). */
  body?: unknown;
  /** The `@Roles(...)` allowlist of the handler; anything else is a role-gate 403. */
  roles: TestRole[];
  /** Snapshot taken before the call; the returned function undoes a real write the call makes. */
  restore?: () => () => void;
  /** On the allowlist but refused INSIDE the handler by a scope helper (403). */
  scopeRefused?: TestRole[];
  /** Status an authorised caller gets (200 reads, 400 empty-body writes, 404 for the random id). */
  okStatus: number;
};

/**
 * What a permitted call proves. 200 is a success path; 400/404 only prove the
 * caller passed the role gate (the empty body / unknown id was then rejected
 * by validation or lookup), and the title must not claim more.
 */
export function permittedMeaning(ep: Endpoint): string {
  if (ep.okStatus === 200) return 'returns 200';
  if (ep.okStatus === 400) return 'passes the role gate (empty body rejected with 400)';
  if (ep.okStatus === 404) return 'passes the role gate (unknown id answers 404)';
  return `returns ${ep.okStatus}`;
}

export type EndpointExpectation = { status: number; reason: 'role-gate' | 'scope-helper' | 'permitted' };

export function endpointExpectation(ep: Endpoint, role: TestRole): EndpointExpectation {
  if (!ep.roles.includes(role)) return { status: 403, reason: 'role-gate' };
  if (ep.scopeRefused?.includes(role)) return { status: 403, reason: 'scope-helper' };
  return { status: ep.okStatus, reason: 'permitted' };
}

export type Kind = 'student' | 'class' | 'school' | 'invoice';

/**
 * Roles that PASS the handler's role gate for the kind. An isolation test only
 * exists for these: a role that the gate refuses never reaches the tenant or
 * school predicate, so its 403 would prove nothing about isolation.
 */
export const ISOLATION_READ_ROLES: Record<Kind, readonly TestRole[]> = {
  student: ['admin', 'teacher', 'parent'], // @Roles on GET /students/:id
  class: ['admin', 'teacher', 'principal'], // CLASSES_READ_ROLES
  school: TEST_ROLES, // @SkipRoles on GET /organization/schools/:id/basic
  invoice: ['admin', 'finance'], // @Roles on GET /finance/invoices/:id (BURSAR is not a tested role)
};
export const ISOLATION_WRITE_ROLES: Record<Exclude<Kind, 'school'>, readonly TestRole[]> = {
  student: ['admin'], // @Roles on PATCH /students/:id
  class: ['admin', 'principal'], // CLASSES_WRITE_ROLES
  invoice: ['admin', 'finance'], // @Roles on PATCH /finance/invoices/:id (BURSAR is not a tested role)
};

export type IsolationExpectation = 'allow' | 'refuse';

/** A tenant-wide role may read inside its own tenant; every cross-tenant call is refused. */
export function isolationExpectation(role: TestRole, callerTenant: TenantKey, foreignTenant: TenantKey): IsolationExpectation {
  return TENANT_WIDE_ROLES.includes(role) && callerTenant === foreignTenant ? 'allow' : 'refuse';
}

export type Scope = { tenant: TenantKey; school: SchoolKey };
export const SCOPE_LABEL = (s: Scope): string => `tenant ${s.tenant} school ${s.school === 's1' ? 1 : 2}`;

/**
 * The scope as the caller sees it: its own tenant is always "A", the other
 * "B". Known-bug pins are keyed by this relation, so a tenant B caller's
 * sibling-school read maps to the same bug as a tenant A caller's.
 */
export const relativeLabel = (s: Scope, callerTenant: TenantKey): string =>
  SCOPE_LABEL({ tenant: s.tenant === callerTenant ? 'A' : 'B', school: s.school });

/** Every scope except the caller's own (tenant X, school 1). */
export function foreignScopes(callerTenant: TenantKey): Scope[] {
  const all: Scope[] = [
    { tenant: 'A', school: 's1' }, { tenant: 'A', school: 's2' },
    { tenant: 'B', school: 's1' }, { tenant: 'B', school: 's2' },
  ];
  return all.filter((s) => !(s.tenant === callerTenant && s.school === 's1'));
}

/** Refusal statuses an isolation check accepts. */
/**
 * A response body without the envelope's `meta` (its timestamp differs on every
 * call): two reads of an untouched record are equal in everything else.
 * Not JSON, or no envelope: the text itself.
 */
export function recordText(text: string): string {
  try {
    const parsed = JSON.parse(text) as unknown;
    if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) return text;
    return JSON.stringify(Object.fromEntries(Object.entries(parsed).filter(([key]) => key !== 'meta')));
  } catch {
    return text;
  }
}

export const isRefusalStatus = (status: number): boolean => status === 403 || status === 404;

/**
 * Body of each cross-scope PATCH probe. It sets a real field, so a backend that
 * wrongly accepted the call would change the record; an empty body changes
 * nothing either way and proves nothing. Fields are those of the backend
 * Update*Dto (student first_name, class name, invoice notes).
 */
export const TAMPER_MARKER = 'E2E-TAMPERED';
export const ISOLATION_PATCH_BODY: Record<'student' | 'class' | 'invoice', Record<string, string>> = {
  student: { first_name: TAMPER_MARKER },
  class: { name: TAMPER_MARKER },
  invoice: { notes: TAMPER_MARKER },
};
