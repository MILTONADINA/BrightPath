import { auditFactsFake } from '../audit/integrity/testing/audit-facts.spec-helper';
/* eslint-disable @typescript-eslint/require-await -- in-memory Prisma double: delegates are async by contract */
import { randomUUID } from 'crypto';
import { Prisma } from '@prisma/client';
import { LearnerRelationshipsService } from './learner-relationships.service';
import { narrowLearnersForPath } from './learner-relationship-path-narrowing.helper';
import { IDENTITY_RELATIONSHIPS_FLAG_ENV } from './learner-relationship-live-set.helper';

/**
 * In-memory learner-relationship store for the feature 21 proofs. The real
 * LearnerRelationshipsService and read helpers run against it; only the
 * database is a double, and $transaction rolls back when its callback fails.
 */
export const ON = { [IDENTITY_RELATIONSHIPS_FLAG_ENV]: 'on' };
export const T = '0a000000-0000-4000-8000-00000000000a';
export const T_OTHER = '0b000000-0000-4000-8000-00000000000b';
export const ORG1 = '11111111-1111-4111-8111-111111111111';
export const ORG2 = '22222222-2222-4222-8222-222222222222';
export const L_A = 'a1000000-0000-4000-8000-0000000000a1'; // sibling A in ORG1
export const L_B = 'b2000000-0000-4000-8000-0000000000b2'; // sibling B in ORG2
export const L_X = 'c3000000-0000-4000-8000-0000000000c3'; // learner of another tenant
export const GUARDIAN = 'd4000000-0000-4000-8000-0000000000d4';
export const USER = 'e5000000-0000-4000-8000-0000000000e5'; // principal of GUARDIAN
export const PAYER = 'f6000000-0000-4000-8000-0000000000f6';
export const ACTOR = '66666666-6666-4666-8666-666666666666';
export const DAY = 86_400_000;

export type Row = Record<string, unknown>;
export type Where = Record<string, unknown>;

export function matches(row: Row, where: Where | undefined): boolean {
  if (!where) return true;
  return Object.entries(where).every(([key, cond]) => {
    if (key === 'OR') return (cond as Where[]).some((w) => matches(row, w));
    if (key === 'AND') return (cond as Where[]).every((w) => matches(row, w));
    const value = row[key] ?? null;
    if (cond === null || typeof cond !== 'object' || cond instanceof Date) {
      return cond instanceof Date
        ? value instanceof Date && value.getTime() === cond.getTime()
        : value === cond;
    }
    const c = cond as Record<string, unknown>;
    const time = (v: unknown) => (v instanceof Date ? v.getTime() : NaN);
    if ('in' in c && !(c.in as unknown[]).includes(value)) return false;
    if ('lte' in c && !(time(value) <= time(c.lte))) return false;
    if ('gt' in c && !(time(value) > time(c.gt))) return false;
    return true;
  });
}

export function table(rows: Row[], uniqueOpen = false) {
  return {
    rows,
    findFirst: async (a: { where?: Where; select?: Row }) => {
      const hit = rows.find((r) => matches(r, a.where));
      return hit ? { ...hit } : null;
    },
    findMany: async (a: { where?: Where; take?: number }) =>
      rows
        .filter((r) => matches(r, a.where))
        .slice(0, a.take ?? 1000)
        .map((r) => ({ ...r })),
    create: async (a: { data: Row }) => {
      const row: Row = {
        id: randomUUID(),
        created_at: new Date(),
        ...a.data,
      };
      if (
        uniqueOpen &&
        rows.some(
          (r) =>
            r.learner_id === row.learner_id &&
            r.party_id === row.party_id &&
            r.purpose === row.purpose &&
            ['active', 'narrowed', 'disputed'].includes(r.state as string),
        )
      ) {
        throw new Prisma.PrismaClientKnownRequestError('unique', {
          code: 'P2002',
          clientVersion: 'test',
        });
      }
      rows.push(row);
      return { ...row };
    },
    updateMany: async (a: { where?: Where; data: Row }) => {
      const hits = rows.filter((r) => matches(r, a.where));
      hits.forEach((r) => Object.assign(r, a.data));
      return { count: hits.length };
    },
  };
}

export function store() {
  const data = {
    students: [
      { id: L_A, tenant_id: T, organization_id: ORG1, deleted_at: null },
      { id: L_B, tenant_id: T, organization_id: ORG2, deleted_at: null },
      { id: L_X, tenant_id: T_OTHER, organization_id: ORG1, deleted_at: null },
    ] as Row[],
    guardians: [{ id: GUARDIAN, tenant_id: T, user_id: USER }] as Row[],
    profiles: [
      { id: PAYER, tenant_id: T },
      { id: USER, tenant_id: T },
    ] as Row[],
    organizations: [
      { id: ORG1, tenant_id: T },
      { id: ORG2, tenant_id: T },
    ] as Row[],
    learner_relationships: [] as Row[],
    learner_relationship_versions: [] as Row[],
    learner_relationship_outbox: [] as Row[],
    audit_logs: [] as Row[],
    invoices: [] as Row[],
  };
  let failOn: string | null = null;
  function api(d: typeof data) {
    return {
      students: table(d.students),
      guardians: table(d.guardians),
      profiles: table(d.profiles),
      organizations: table(d.organizations),
      learner_relationships: table(d.learner_relationships, true),
      learner_relationship_versions: table(d.learner_relationship_versions),
      learner_relationship_outbox: table(d.learner_relationship_outbox),
      invoices: table(d.invoices),
      ...auditFactsFake(),
      audit_logs: {
        ...table(d.audit_logs),
        create: async (a: { data: Row }) => {
          if (failOn && a.data.action === failOn) {
            throw new Error('audit write failed');
          }
          d.audit_logs.push({ ...a.data });
          return a.data;
        },
      },
    };
  }
  const prisma = {
    ...api(data),
    // Commit only when the callback resolves; otherwise restore the snapshot.
    $transaction: async (fn: (tx: unknown) => Promise<unknown>) => {
      const before = structuredClone(data);
      try {
        return await fn(api(data));
      } catch (error) {
        for (const key of Object.keys(data) as Array<keyof typeof data>) {
          data[key].splice(0, data[key].length, ...before[key]);
        }
        throw error;
      }
    },
  };
  return {
    data,
    prisma,
    failAuditOn: (action: string | null) => {
      failOn = action;
    },
  };
}

export type Store = ReturnType<typeof store>;
export const ctx = (
  organizationIds: string[] = [ORG1, ORG2],
  tenantId = T,
) => ({
  tenantId,
  actorUserId: ACTOR,
  scope: { tenantWide: false, organizationIds },
});
export const service = (s: Store) =>
  new LearnerRelationshipsService(s.prisma as never);
export const reader = (s: Store) => s.prisma as never;
export const past = () => new Date(Date.now() - 30 * DAY).toISOString();

export async function establish(
  s: Store,
  learner: string,
  purpose: string,
  party: { type: 'guardian' | 'principal'; id: string },
  over: Record<string, unknown> = {},
) {
  return service(s).establish(ctx(), {
    intent_id: randomUUID(),
    learner_id: learner,
    party_type: party.type,
    party_id: party.id,
    purpose,
    effective_from: past(),
    proof_ref: 'proof:doc-1',
    ...over,
  } as never);
}
export const asGuardian = { type: 'guardian' as const, id: GUARDIAN };
export const asPayer = { type: 'principal' as const, id: PAYER };

export const revoke = (s: Store, rel: { id: string; version: number }) =>
  service(s).transition(ctx(), rel.id, {
    intent_id: randomUUID(),
    transition: 'revoke',
    expected_version: rel.version,
  } as never);

export const kept = (
  s: Store,
  user: string,
  candidates: string[],
  projection: Parameters<typeof narrowLearnersForPath>[5],
  at?: Date,
) =>
  narrowLearnersForPath(
    reader(s),
    T,
    [ORG1, ORG2],
    user,
    candidates,
    projection,
    {
      env: ON,
      at,
    },
  );
