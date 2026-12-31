import { Prisma } from '@prisma/client';
import { randomUUID } from 'node:crypto';

export const [tenant, school, grade, year, group, studentId] = Array.from(
  { length: 6 },
  () => randomUUID(),
);
export const [drafter, publisher, registrar, learner] = Array.from(
  { length: 4 },
  () => randomUUID(),
);
const staff: readonly string[] = [drafter, publisher, registrar];

function keyStore() {
  type Stored = Record<string, unknown>;
  type Where = { key: string; response?: { equals: unknown } };
  const rows = new Map<string, Stored>();
  const hit = ({ key, response }: Where) => {
    const row = rows.get(key);
    if (!row || !response) return row;
    return JSON.stringify(row.response) === JSON.stringify(response.equals)
      ? row
      : undefined;
  };
  return {
    create: ({ data }: { data: Stored }) => {
      const key = data.key as string;
      if (rows.has(key))
        return Promise.reject(
          Object.assign(new Error('dup'), { code: 'P2002' }),
        );
      rows.set(key, { ...data });
      return Promise.resolve(data);
    },
    findFirst: ({ where }: { where: Where }) =>
      Promise.resolve(rows.get(where.key) ?? null),
    update: ({ where, data }: { where: Where; data: Stored }) =>
      Promise.resolve(Object.assign(rows.get(where.key) as Stored, data)),
    updateMany: ({ where, data }: { where: Where; data: Stored }) => {
      const row = hit(where);
      if (row) Object.assign(row, data);
      return Promise.resolve({ count: row ? 1 : 0 });
    },
    deleteMany: ({ where }: { where: Where }) => {
      const row = hit(where);
      if (row) rows.delete(where.key);
      return Promise.resolve({ count: row ? 1 : 0 });
    },
  };
}

/** The rows the journey changes. */
export function world() {
  const state = {
    submittedBy: learner,
    proof: 'fresh',
    deleted: false,
    status: 'enrolled',
    isolation: 'read committed',
    nominated: true,
    trace: [] as string[],
    revoked: false,
    confirmedAt: null as Date | null,
    enrolled: new Set<string>(),
  };
  const answer = (
    strings: TemplateStringsArray | Prisma.Sql,
    args: unknown[],
  ): object[] => {
    const query = 'strings' in strings ? strings : Prisma.sql(strings, ...args);
    const sql = query.sql;
    state.trace.push(sql);
    if (sql.includes('public.access_duty_')) return [];
    if (sql.includes('transaction_isolation'))
      return [{ epoch_ms: Date.now(), isolation: state.isolation }];
    if (sql.includes('student_enrollments e')) {
      if (state.deleted && sql.includes('e.deleted_at is null')) return [];
      if (state.status !== 'enrolled' && !query.values.includes(state.status))
        return [];
    }
    if (sql.includes('for update'))
      return [
        {
          student_id: studentId,
          draft_id: group,
          confirmed_at: state.confirmedAt,
          submitted_by: state.submittedBy,
          withdrawn_at: null,
        },
      ];
    if (sql.includes('coalesce(max(base_version')) return [{ version: 0 }];
    if (sql.includes('d.drafted_by,d.year_id'))
      return [
        {
          id: group,
          drafted_by: drafter,
          year_id: year,
          grade_id: grade,
          program_id: null,
          name: 'Arts',
          base_version: 0,
          minimum: 1,
          maximum: 1,
          subjects: ['Art'],
          exclusions: [],
          prerequisites: [],
        },
      ];
    if (sql.includes('select code from'))
      return [{ code: 'Art', is_core: false }];
    if (sql.includes('select subject_code from school_option_choices'))
      return [{ subject_code: 'Art' }];
    if (sql.includes('select a.id from school_option_selections')) return [];
    return [{ id: year }];
  };
  const db = {
    idempotency_keys: keyStore(),
    students: {
      findFirst: jest.fn().mockResolvedValue({ profile_id: learner }),
    },
    student_subject_enrollments: {
      findMany: jest.fn().mockResolvedValue([]),
      // The active-enrolment unique index: a second insert returns nothing.
      createManyAndReturn: jest.fn(
        ({ data }: { data: { subject_code: string }[] }) =>
          data
            .filter((row) => !state.enrolled.has(row.subject_code))
            .map(({ subject_code }) => {
              state.enrolled.add(subject_code);
              return { id: randomUUID(), subject_code };
            }),
      ),
    },
    $executeRaw: jest.fn((strings: TemplateStringsArray | Prisma.Sql) => {
      state.trace.push('strings' in strings ? strings.sql : strings.join('?'));
      return 1;
    }),
    $queryRaw: jest.fn(
      (strings: TemplateStringsArray | Prisma.Sql, ...args: unknown[]) =>
        answer(strings, args),
    ),
    $transaction: async (
      work: (tx: object) => Promise<object>,
      opts?: { isolationLevel: string },
    ) => {
      state.isolation =
        opts?.isolationLevel === 'ReadCommitted'
          ? 'read committed'
          : 'serializable';
      try {
        return await work(db);
      } finally {
        state.isolation = 'read committed';
      }
    },
    user_roles: { findFirst: () => null },
    profiles: {
      findFirst: () => ({ id: publisher, status: 'active' }),
      findMany: () => [{ id: publisher }],
    },
    access_duty_conflicts: { findMany: () => [] },
    access_grants: {
      findMany: ({
        where,
      }: {
        where: {
          principal_id: string;
          tenant_id: string;
          role?: object | null;
        };
      }) =>
        where.role === null && state.nominated
          ? [
              {
                id: group,
                tenant_id: tenant,
                organization_id: school,
                scope_kind: 'SCHOOL',
                status: 'ACTIVE',
                principal_id: publisher,
                mfa_condition: 'REQUIRED',
              },
            ]
          : !state.revoked &&
              where.tenant_id === tenant &&
              staff.includes(where.principal_id)
            ? [
                {
                  id: school,
                  principal_id: where.principal_id,
                  organization_id: school,
                  role: 'school_administrator',
                },
              ]
            : [],
    },
    access_grant_revocations: { findMany: () => [] },
    schools: { findMany: () => [] },
    organizations: {
      findFirst: () => ({ id: school }),
      findMany: () => [
        { id: school, type: 'school', is_active: true, archived_at: null },
      ],
    },
  };
  return { db, state };
}
