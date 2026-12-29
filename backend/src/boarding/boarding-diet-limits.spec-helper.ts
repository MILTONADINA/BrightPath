import { PrismaService } from '../prisma/prisma.service';

/**
 * Feature 06 FR-014 test support: a small stateful in-memory database for the
 * diet-limit lifecycle. It honours the where shapes the helpers use (equality,
 * `in`, null, the guardian relation filter, ordering, cursor and take), so a
 * dropped tenant, school or principal predicate changes what a test sees.
 */
export type Row = Record<string, unknown>;

export const TENANT = '10000000-0000-4000-8000-000000000001';
export const SCHOOL = '20000000-0000-4000-8000-000000000001';
export const OTHER_SCHOOL = '20000000-0000-4000-8000-000000000002';
export const LEARNER = '30000000-0000-4000-8000-000000000001';
export const SIBLING = '30000000-0000-4000-8000-000000000002';
export const WITHDRAWN_LEARNER = '30000000-0000-4000-8000-000000000003';
export const OTHER_TENANT_LEARNER = '30000000-0000-4000-8000-000000000004';
export const UNKNOWN = '30000000-0000-4000-8000-0000000000ff';
export const MOTHER = '40000000-0000-4000-8000-000000000001';
export const FATHER = '40000000-0000-4000-8000-000000000002';
export const SIBLING_GUARDIAN = '40000000-0000-4000-8000-000000000003';
export const NO_CUSTODY = '40000000-0000-4000-8000-000000000004';
export const STAFF = '40000000-0000-4000-8000-000000000005';
export const OTHER_TENANT = '10000000-0000-4000-8000-000000000002';

const guardianRecord = (userId: string) => userId.replace(/^4/, '5');

export interface DietDb {
  prisma: PrismaService;
  students: Row[];
  limits: Row[];
  audits: Row[];
  links: Row[];
  relationships: Row[];
}

function matches(row: Row, where: Row = {}): boolean {
  return Object.entries(where).every(([key, expected]) => {
    if (key === 'guardians') {
      return matches(row.guardians as Row, expected as Row);
    }
    if (key === 'AND') {
      return (expected as Row[]).every((part) => matches(row, part));
    }
    if (key === 'OR') {
      return (expected as Row[]).some((part) => matches(row, part));
    }
    if (expected !== null && typeof expected === 'object') {
      const filter = expected as {
        in?: unknown[];
        lte?: Date;
        gt?: Date;
      };
      const value = row[key];
      if (filter.in) return filter.in.includes(value);
      if (filter.lte) return (value as Date) <= filter.lte;
      if (filter.gt) return value !== null && (value as Date) > filter.gt;
      return false;
    }
    return row[key] === expected;
  });
}

export function dietDb(): DietDb {
  const students: Row[] = [
    [LEARNER, TENANT, null],
    [SIBLING, TENANT, null],
    [WITHDRAWN_LEARNER, TENANT, new Date('2026-12-01T00:00:00Z')],
    [OTHER_TENANT_LEARNER, OTHER_TENANT, null],
  ].map(([id, tenant_id, deleted_at]) => ({
    id,
    tenant_id,
    organization_id: SCHOOL,
    deleted_at,
  }));
  const link = (
    studentId: string,
    userId: string,
    custody: string | null = null,
    tenantId = TENANT,
  ): Row => ({
    tenant_id: tenantId,
    student_id: studentId,
    guardian_id: guardianRecord(userId),
    custody_rights: custody,
    guardians: { tenant_id: tenantId, user_id: userId },
  });
  const links: Row[] = [
    link(LEARNER, MOTHER),
    link(LEARNER, FATHER, 'full'),
    link(LEARNER, NO_CUSTODY, 'none'),
    link(SIBLING, SIBLING_GUARDIAN),
    link(WITHDRAWN_LEARNER, MOTHER),
    link(OTHER_TENANT_LEARNER, MOTHER, null, OTHER_TENANT),
  ];
  const limits: Row[] = [];
  const audits: Row[] = [];
  const relationships: Row[] = [];
  let seq = 0;

  const table = (rows: Row[]) => ({
    findFirst: ({ where }: { where?: Row }) =>
      Promise.resolve(rows.find((row) => matches(row, where)) ?? null),
    findMany: (args: {
      where?: Row;
      cursor?: { id: string };
      skip?: number;
      take?: number;
    }) => {
      // Rows are appended in time order; boarding lists read newest first.
      const ordered = rows.filter((row) => matches(row, args.where)).reverse();
      const from = args.cursor
        ? ordered.findIndex((row) => row.id === args.cursor?.id) +
          (args.skip ?? 0)
        : 0;
      return Promise.resolve(
        ordered.slice(from, args.take ? from + args.take : undefined),
      );
    },
    count: ({ where }: { where?: Row }) =>
      Promise.resolve(rows.filter((row) => matches(row, where)).length),
  });

  const db = {
    students: table(students),
    student_guardians: table(links),
    learner_relationships: table(relationships),
    guardians: {
      findMany: ({ where }: { where: Row }) =>
        Promise.resolve(
          links
            .filter((row) => matches(row.guardians as Row, where))
            .map((row) => ({ id: row.guardian_id })),
        ),
    },
    organizations: table([{ id: SCHOOL, tenant_id: TENANT }]),
    boarding_diet_limits: {
      ...table(limits),
      create: ({ data }: { data: Row }) => {
        seq += 1;
        const row = {
          id: `70000000-0000-4000-8000-${String(seq).padStart(12, '0')}`,
          created_at: new Date(Date.UTC(2026, 11, 23, 8, 0, seq)),
          withdrawn_at: null,
          withdrawn_by: null,
          withdraw_intent_id: null,
          ...data,
        };
        limits.push(row);
        return Promise.resolve(row);
      },
      updateMany: ({ where, data }: { where: Row; data: Row }) => {
        const hit = limits.filter((row) => matches(row, where));
        hit.forEach((row) => Object.assign(row, data));
        return Promise.resolve({ count: hit.length });
      },
    },
    audit_logs: {
      create: ({ data }: { data: Row }) => {
        audits.push(data);
        return Promise.resolve(data);
      },
    },
    $queryRaw: () => Promise.resolve([{ id: LEARNER }]),
    $transaction: (work: (tx: unknown) => unknown) => work(db),
  };
  return {
    prisma: db as unknown as PrismaService,
    students,
    limits,
    audits,
    links,
    relationships,
  };
}
