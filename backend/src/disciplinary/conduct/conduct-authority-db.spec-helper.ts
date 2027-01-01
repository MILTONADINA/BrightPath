import { Prisma } from '@prisma/client';
import { asPrisma } from '../../common/testing/prisma-double.spec-helper';
import { NamedApproverService } from '../../approver-grants/named-approver.service';
import { ConductPurposeGrantService } from './conduct-purpose-grant.service';
import { ConductSafetyAssignmentService } from './conduct-safety-assignment.service';
import type { PrincipalActor } from '../../auth/principal-capabilities.guard';
import type { ConductAuthorityCeremonyDto } from './conduct-authority.dto';

type Row = Record<string, unknown>;
export const uid = (n: number) =>
  `10000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
export const TENANT = uid(1),
  SCHOOL = uid(2),
  ACTOR = uid(3),
  RECIPIENT = uid(4),
  POLICY = uid(5),
  MANDATE = uid(6),
  SAFETY_MANDATE = uid(8),
  RETENTION_MANDATE = uid(9);
/** The school's nominations of ACTOR, one per conduct approver family. */
export const NOMINATIONS = {
  'conduct.purpose_grants': MANDATE,
  'conduct.safety_appointments': SAFETY_MANDATE,
  'conduct.retention_appointments': RETENTION_MANDATE,
} as const;
export const nominationFor = (kind: Kind) =>
  NOMINATIONS[
    kind.startsWith('purpose.')
      ? 'conduct.purpose_grants'
      : kind.startsWith('safety.')
        ? 'conduct.safety_appointments'
        : 'conduct.retention_appointments'
  ];
export const actor: PrincipalActor = {
  tenantId: TENANT,
  principalId: ACTOR,
  mfaVerified: false,
  impersonated: false,
};
export const KINDS = [
  'purpose.issue',
  'purpose.renew',
  'purpose.withdraw',
  'safety.appoint',
  'safety.revoke',
  'safety.reinstate',
  'retention.appoint',
  'retention.revoke',
  'retention.reinstate',
] as const;
export type Kind = (typeof KINDS)[number];
/** Expiries are counted from the running clock, so no fixture dies on a date. */
export const inOneYear = () => new Date(Date.now() + 365 * 86_400_000);
export const dto = (n = 1): ConductAuthorityCeremonyDto => ({
  organization_id: SCHOOL,
  intent_id: uid(100 + n),
  authority_grant_id: MANDATE,
  expected_authority_version: 1,
  expected_version: 0,
  policy_version_id: POLICY,
  reason_code: 'school_policy',
});

const record = (v: unknown): Row => {
  if (!v || typeof v !== 'object' || Array.isArray(v) || v instanceof Date)
    throw new Error('expected record');
  return v as Row;
};
const scalar = (v: unknown) =>
  Object.prototype.toString.call(v) === '[object Date]' ? Number(v) : v;
function condition(value: unknown, cond: unknown): boolean {
  if (Object.prototype.toString.call(cond) === '[object Date]')
    return scalar(value) === scalar(cond);
  if (cond === null) return value == null;
  if (typeof cond !== 'object') return value === cond;
  const c = record(cond);
  return Object.entries(c).every(([op, operand]) => {
    if (op === 'in') return Array.isArray(operand) && operand.includes(value);
    if (op === 'equals')
      return JSON.stringify(value) === JSON.stringify(operand);
    // A to-one relation filter: a row that carries no such relation matches none.
    if (op === 'is')
      return value != null && matches(record(value), record(operand));
    if (op === 'has') return Array.isArray(value) && value.includes(operand);
    if (op === 'not')
      return operand === null ? value != null : !condition(value, operand);
    if (op === 'none')
      return (
        Array.isArray(value) &&
        !value.some((r) => matches(record(r), record(operand)))
      );
    const v = scalar(value),
      bound = scalar(operand);
    if (op === 'gt' || op === 'lte') {
      if (typeof v !== 'number' || typeof bound !== 'number') return false;
      return op === 'gt' ? v > bound : v <= bound;
    }
    throw new Error(`unmodelled operator: ${op}`);
  });
}
function matches(row: Row, where: Row = {}): boolean {
  return Object.entries(where).every(([name, cond]) => {
    if (name === 'OR' || name === 'AND') {
      if (!Array.isArray(cond)) throw new Error('logical array required');
      return name === 'OR'
        ? cond.some((w) => matches(row, record(w)))
        : cond.every((w) => matches(row, record(w)));
    }
    if (name === 'NOT') return !matches(row, record(cond));
    if (name === 'students') return matches(record(row[name]), record(cond));
    return condition(row[name], cond);
  });
}
interface Args {
  where?: Row;
  data?: Row;
  select?: Row;
  orderBy?: Row | Row[];
  take?: number;
}

/** Predicate-sensitive diagnostic double. Actual SQL is separately replayed in PGlite. */
export class ConductAuthorityDb {
  sessionLive = false;
  afterLock?: () => void;
  tables: Record<string, Row[]> = {};
  sequence = 1000;
  failAudit = false;
  failEvent = false;
  queries: { table: string; args: Args }[] = [];
  sqlCalls: Prisma.Sql[] = [];
  isolation = 'read committed';
  private tail = Promise.resolve();
  rows(name: string): Row[] {
    return (this.tables[name] ??= []);
  }
  seed(name: string, row: Row): Row {
    const full = { id: uid(++this.sequence), created_at: new Date(), ...row };
    this.rows(name).push(full);
    return full;
  }
  private select(row: Row, select?: Row): Row {
    return select
      ? Object.fromEntries(Object.keys(select).map((p) => [p, row[p]]))
      : { ...row };
  }
  private find(table: string, args: Args): Row[] {
    this.queries.push({ table, args });
    const rows = this.rows(table).filter((row) =>
      matches(
        {
          ...row,
          ...(table === 'conduct_purpose_grants'
            ? {
                withdrawals: this.rows('conduct_purpose_withdrawals').filter(
                  (w) =>
                    w.grant_id === row.id &&
                    w.tenant_id === row.tenant_id &&
                    w.organization_id === row.organization_id,
                ),
              }
            : {}),
        },
        args.where,
      ),
    );
    const orders = args.orderBy
      ? Array.isArray(args.orderBy)
        ? args.orderBy
        : [args.orderBy]
      : [];
    rows.sort((a, b) => {
      for (const order of orders)
        for (const [field, direction] of Object.entries(order)) {
          const av = scalar(a[field]),
            bv = scalar(b[field]);
          if (
            (typeof av === 'string' && typeof bv === 'string') ||
            (typeof av === 'number' && typeof bv === 'number')
          ) {
            if (av !== bv)
              return (av < bv ? -1 : 1) * (direction === 'desc' ? -1 : 1);
          }
        }
      return 0;
    });
    return rows
      .slice(0, args.take ?? rows.length)
      .map((r) => this.select(r, args.select));
  }
  private delegate(table: string) {
    return {
      findFirst: (args: Args) =>
        Promise.resolve(this.find(table, args)[0] ?? null),
      findMany: (args: Args) => Promise.resolve(this.find(table, args)),
      create: (args: Args) => {
        if (table === 'audit_logs' && this.failAudit)
          throw new Error('audit unavailable');
        if (table === 'conduct_authority_events' && this.failEvent)
          throw new Error('event unavailable');
        const data = args.data ?? {};
        if (table === 'conduct_record_reviews' && data.previous_id) {
          const parent = this.rows(table).find(
            (row) => row.id === data.previous_id,
          );
          if (parent) parent.next = { id: data.id };
        }
        if (
          table === 'conduct_safety_assignments' &&
          this.rows(table).some((r) =>
            ['tenant_id', 'organization_id', 'user_id', 'capability'].every(
              (p) => r[p] === data[p],
            ),
          )
        ) {
          throw new Prisma.PrismaClientKnownRequestError('duplicate tuple', {
            code: 'P2002',
            clientVersion: 'test',
          });
        }
        return Promise.resolve(
          this.select(this.seed(table, data), args.select),
        );
      },
      updateMany: (args: Args) => {
        const rows = this.rows(table).filter((r) => matches(r, args.where));
        for (const row of rows)
          for (const [field, value] of Object.entries(args.data ?? {})) {
            row[field] =
              field === 'version'
                ? Number(row.version) + Number(record(value).increment)
                : value;
          }
        return Promise.resolve({ count: rows.length });
      },
    };
  }
  readonly client = () =>
    asPrisma(
      new Proxy(
        {},
        {
          get: (_obj, p) => {
            // The database clock the named-approver check reads after its lock.
            if (p === '$queryRaw')
              return (query?: readonly string[] | Prisma.Sql) => {
                if (
                  query &&
                  'sql' in query &&
                  query.sql.includes('auth_mfa_elevations')
                )
                  return Promise.resolve(
                    this.sessionLive
                      ? [
                          {
                            factor_id: uid(70),
                            elevated_at: new Date(),
                            principal_epoch: 1,
                          },
                        ]
                      : [],
                  );
                // The published duty rules (feature 82): this world has none.
                return Promise.resolve(
                  (query && 'sql' in query
                    ? query.sql
                    : query?.join('')
                  )?.includes('access_duty_')
                    ? []
                    : [{ epoch_ms: Date.now(), isolation: this.isolation }],
                );
              };
            if (p === '$executeRaw')
              return (query: Prisma.Sql) => {
                this.sqlCalls.push(query);
                this.afterLock?.();
                return Promise.resolve(0);
              };
            if (p === '$transaction')
              return async <T>(
                fn: (
                  tx: ReturnType<ConductAuthorityDb['client']>,
                ) => Promise<T>,
              ) => {
                const previous = this.tail;
                let unlock = () => {};
                this.tail = new Promise<void>((resolve) => {
                  unlock = resolve;
                });
                await previous;
                const before = structuredClone(this.tables);
                try {
                  return await fn(this.client());
                } catch (error) {
                  this.tables = before;
                  throw error;
                } finally {
                  unlock();
                }
              };
            return this.delegate(String(p));
          },
        },
      ),
    );
}

export function world(grantOnly = false) {
  const db = new ConductAuthorityDb();
  db.seed('organizations', {
    id: SCHOOL,
    tenant_id: TENANT,
    type: 'school',
    schools: { tenant_id: TENANT, is_active: true },
    parent_organization_id: null,
    is_active: true,
    archived_at: null,
  });
  db.seed('public_users', {
    id: RECIPIENT,
    tenant_id: TENANT,
    status: 'active',
  });
  db.seed('public_users', { id: ACTOR, tenant_id: TENANT, status: 'active' });
  db.seed('conduct_policy_versions', {
    id: POLICY,
    tenant_id: TENANT,
    organization_id: SCHOOL,
    effective_from: new Date(0),
    effective_until: null,
  });
  for (const id of [ACTOR, RECIPIENT]) {
    db.seed('profiles', {
      id,
      tenant_id: TENANT,
      status: 'active',
      archived_at: null,
    });
    if (grantOnly) {
      seedNomination(db, 'conduct.purpose_grants', {
        principal_id: id,
        role: 'teacher',
        operations: [],
      });
      continue;
    }
    db.seed('user_roles', {
      tenant_id: TENANT,
      organization_id: SCHOOL,
      user_id: id,
      role: 'teacher',
    });
  }
  for (const [family, id] of Object.entries(NOMINATIONS))
    seedNomination(db, family, { id });
  const approver = new NamedApproverService(db.client(), {
    user: { tenant_id: TENANT },
  });
  return {
    db,
    approver,
    purposes: new ConductPurposeGrantService(db.client(), approver),
    assignments: new ConductSafetyAssignmentService(db.client(), approver),
  };
}

/** The shape feature 30 writes: one approver operation, no purposes, no role. */
export function seedNomination(
  db: ConductAuthorityDb,
  family: string,
  overrides: Row = {},
): Row {
  return db.seed('access_grants', {
    tenant_id: TENANT,
    organization_id: SCHOOL,
    principal_id: ACTOR,
    scope_kind: 'SCHOOL',
    role: null,
    status: 'ACTIVE',
    delegable: false,
    operations: [`school.named_approver.${family}`],
    purposes: [],
    forbidden_purposes: [],
    version: 1,
    effective_from: new Date(0),
    effective_to: inOneYear(),
    granted_by: uid(7),
    mfa_condition: 'NONE',
    ...overrides,
  });
}

export function prepare(kind: Kind, w = world()) {
  const input = { ...dto(), authority_grant_id: nominationFor(kind) };
  let subject = RECIPIENT;
  let id = uid(20);
  const expires_at = new Date(Date.now() + 86_400_000).toISOString();
  if (kind.startsWith('purpose.') && kind !== 'purpose.issue') {
    w.db.seed('conduct_purpose_grants', {
      id,
      tenant_id: TENANT,
      organization_id: SCHOOL,
      principal_id: subject,
      partition: 'witness',
      version: 1,
      granted_by: ACTOR,
      expires_at: null,
    });
    input.expected_version = 1;
  }
  const capability = kind.startsWith('retention.')
    ? 'conduct_retention_operator'
    : 'conduct_safety_authority';
  if (!kind.startsWith('purpose.') && !kind.endsWith('appoint')) {
    w.db.seed('conduct_safety_assignments', {
      id,
      tenant_id: TENANT,
      organization_id: SCHOOL,
      user_id: subject,
      capability,
      version: 1,
      revoked_at: kind.endsWith('reinstate') ? new Date() : null,
      granted_by: ACTOR,
    });
    input.expected_version = 1;
  }
  const run = (
    who: PrincipalActor = actor,
    body: ConductAuthorityCeremonyDto = input,
  ) => {
    if (kind === 'purpose.issue')
      return w.purposes.issue(who, {
        ...body,
        principal_id: subject,
        partition: 'witness',
        expires_at,
      });
    if (kind === 'purpose.renew')
      return w.purposes.renew(who, id, { ...body, expires_at });
    if (kind === 'purpose.withdraw') return w.purposes.withdraw(who, id, body);
    if (kind.endsWith('appoint'))
      return w.assignments.appoint(who, {
        ...body,
        principal_id: subject,
        capability,
      });
    return kind.endsWith('revoke')
      ? w.assignments.revoke(who, id, body)
      : w.assignments.reinstate(who, id, body);
  };
  return {
    ...w,
    input,
    run,
    setId: (value: string) => {
      id = value;
    },
    setSubject: (value: string) => {
      subject = value;
      for (const row of w.db.rows('conduct_purpose_grants'))
        row.principal_id = value;
      for (const row of w.db.rows('conduct_safety_assignments'))
        row.user_id = value;
    },
  };
}
