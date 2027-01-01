import { Prisma } from '@prisma/client';

export const TENANT = '10000000-0000-4000-8000-000000000001';
export const OTHER_TENANT = '10000000-0000-4000-8000-000000000002';
export const SCHOOL = '70000000-0000-4000-8000-000000000001';
export const SIBLING = '70000000-0000-4000-8000-000000000002';
export const OTHER_TENANT_SCHOOL = '70000000-0000-4000-8000-000000000003';
export const ACTOR = 'b0000000-0000-4000-8000-000000000001';
export const INTENT_A = '2b6f0cc9-8a3e-4d37-9a0d-3d8b1d1f6c11';
export const INTENT_B = '2b6f0cc9-8a3e-4d37-9a0d-3d8b1d1f6c12';

type Row = Record<string, unknown> & {
  id: string;
  tenant_id: string;
  organization_id: string;
  intent_id: string;
  created_at: Date;
};
type Where = Record<string, unknown>;

/** Does the row satisfy the equality / `in` predicates of a Prisma where? */
function matches(row: Where, where: Where): boolean {
  return Object.entries(where).every(([key, want]) => {
    if (key === 'OR') {
      return (want as Where[]).some((clause) => matches(row, clause));
    }
    const have = row[key];
    if (want !== null && typeof want === 'object' && !(want instanceof Date)) {
      const filter = want as { in?: unknown[]; lt?: unknown };
      if (filter.in) return filter.in.includes(have);
      if (filter.lt !== undefined) {
        return (have as Date | string) < (filter.lt as Date | string);
      }
    }
    return want instanceof Date
      ? (have as Date).getTime() === want.getTime()
      : have === want;
  });
}

/**
 * In-memory stand-in for the three tables the admission writes: it enforces the
 * (tenant, school, intent) unique key like the migration, and rolls a failed
 * transaction back like Postgres.
 */
export function createAdmissionPrismaFake(
  schools: readonly { id: string; tenant_id: string }[] = [
    { id: SCHOOL, tenant_id: TENANT },
    { id: SIBLING, tenant_id: TENANT },
    { id: OTHER_TENANT_SCHOOL, tenant_id: OTHER_TENANT },
  ],
) {
  const state = {
    admissions: [] as Row[],
    audits: [] as Record<string, unknown>[],
    failAudit: false,
    findManyArgs: [] as Record<string, unknown>[],
    findFirstArgs: [] as Record<string, unknown>[],
  };
  let seq = 0;
  const tables = {
    schools: {
      findFirst: ({ where }: { where: Where }) =>
        Promise.resolve(
          schools.find((school) => school.id === where.organization_id) ?? null,
        ),
    },
    $executeRaw: () => Promise.resolve(0),
    workflow_outcome_admissions: {
      findFirst: (args: { where: Where }) => {
        state.findFirstArgs.push(args.where);
        return Promise.resolve(
          state.admissions.find((row) => matches(row, args.where)) ?? null,
        );
      },
      findMany: (args: { where: Where; take: number }) => {
        state.findManyArgs.push(args.where);
        const found = state.admissions
          .filter((row) => matches(row, args.where))
          .sort(
            (a, b) =>
              b.created_at.getTime() - a.created_at.getTime() ||
              (a.id < b.id ? 1 : -1),
          );
        return Promise.resolve(found.slice(0, args.take));
      },
      create: ({ data }: { data: Record<string, unknown> }) => {
        const clash = state.admissions.some(
          (row) =>
            row.tenant_id === data.tenant_id &&
            row.organization_id === data.organization_id &&
            row.intent_id === data.intent_id,
        );
        if (clash) {
          return Promise.reject(
            new Prisma.PrismaClientKnownRequestError('unique', {
              code: 'P2002',
              clientVersion: 'test',
            }),
          );
        }
        seq += 1;
        const row = {
          ...data,
          id: `00000000-0000-4000-8000-${String(seq).padStart(12, '0')}`,
          created_at: new Date(Date.UTC(2026, 10, 10, 12, 0, seq)),
        } as Row;
        state.admissions.push(row);
        return Promise.resolve(row);
      },
    },
    audit_logs: {
      create: ({ data }: { data: Record<string, unknown> }) => {
        if (state.failAudit) return Promise.reject(new Error('audit down'));
        state.audits.push(data);
        return Promise.resolve(data);
      },
    },
  };
  const api = {
    ...tables,
    $transaction: async <T>(run: (tx: typeof tables) => Promise<T>) => {
      const admissions = [...state.admissions];
      const audits = [...state.audits];
      try {
        return await run(tables);
      } catch (error) {
        state.admissions = admissions;
        state.audits = audits;
        throw error;
      }
    },
  };
  return { prisma: api, state };
}
