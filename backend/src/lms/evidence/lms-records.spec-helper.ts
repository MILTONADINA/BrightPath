import { tap } from 'rxjs';
/**
 * The real LmsEvidenceModule behind a signed-in person holding only named
 * grants, over an in-memory store that applies the filters the code sends.
 */
import type { ExecutionContext, INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { randomUUID } from 'node:crypto';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { BrightPathValidationPipe } from '../../common/validation/brightpath-validation.pipe';
import { PrismaService } from '../../prisma/prisma.service';
import {
  grantTables,
  namedGrant,
  staffGrant,
  withPrincipalReads,
  TENANT,
  SCHOOL,
  TEACHER,
} from '../lms-named-grant.spec-helper';
import { LmsEvidenceModule } from './lms-evidence.module';

export type Row = Record<string, unknown>;
export const DRAFTER = TEACHER;
export const PUBLISHER = '11111111-1111-4111-8111-111111111111';
export const LEARNER = '22222222-2222-4222-8222-222222222222';
export const COURSE = '33333333-3333-4333-8333-333333333333';
export const MODULE = '44444444-4444-4444-8444-444444444444';
export const MATERIAL = '55555555-5555-4555-8555-555555555555';
export const TEXT = '66666666-6666-4666-8666-666666666666';
export const MEASUREMENT = '77777777-7777-4777-8777-777777777777';
export { TENANT, SCHOOL };

const compare = (value: unknown, operator: string, bound: unknown): boolean => {
  if (operator === 'in') return (bound as unknown[]).includes(value);
  if (operator === 'not') return (value ?? null) !== bound;
  if (operator === 'lt') return (value as bigint) < (bound as bigint);
  if (operator === 'gt') return (value as string) > (bound as string);
  if (operator === 'some') return (value as Row[]).some((r) => hit(r, bound));
  return hit(value as Row, { [operator]: bound });
};
function hit(row: Row, where: unknown): boolean {
  return Object.entries((where ?? {}) as Row).every(([key, expected]) => {
    if (expected === undefined) return true;
    const value = row?.[key] ?? null;
    if (expected === null || typeof expected !== 'object')
      return value === expected;
    return Object.entries(expected as Row).every(
      ([operator, bound]) =>
        bound === undefined || compare(value, operator, bound),
    );
  });
}

function table(rows: Row[]) {
  let seq = 0n;
  const find = (query: {
    where?: Row;
    orderBy?: Row;
    take?: number;
  }): Row[] => {
    const out = rows.filter((row) => hit(row, query.where));
    const [key, direction] = Object.entries(query.orderBy ?? {})[0] ?? [];
    if (key)
      out.sort(
        (a, b) =>
          ((a[key] as number) < (b[key] as number) ? -1 : 1) *
          (direction === 'desc' ? -1 : 1),
      );
    return out.slice(0, query.take);
  };
  return {
    rows,
    findMany: (query: Parameters<typeof find>[0]) =>
      Promise.resolve(find(query)),
    findFirst: (query: Parameters<typeof find>[0]) =>
      Promise.resolve(find(query)[0] ?? null),
    create: ({ data }: { data: Row }) => {
      const row = { id: randomUUID(), seq: ++seq, ...data };
      rows.push({ published_at: null, published_by: null, ...row });
      return Promise.resolve(rows[rows.length - 1]);
    },
    update: ({ where, data }: { where: Row; data: Row }) =>
      Promise.resolve(
        Object.assign(
          rows.find((r) => hit(r, where))!,
          data,
        ),
      ),
    groupBy: ({ where }: { where: Row }) => {
      const found = rows.filter((row) => hit(row, where));
      const keys = [...new Set(found.map((r) => r.subject_key))];
      return Promise.resolve(
        keys.map((key) => ({
          subject_key: key,
          _max: { seq: found.filter((r) => r.subject_key === key).at(-1)?.seq },
        })),
      );
    },
  };
}

const person = (id: string): Row => ({
  id,
  tenant_id: TENANT,
  archived_at: null,
  status: 'active',
});

export function world(grants: Row[]) {
  const school = { tenant_id: TENANT, organization_id: SCHOOL };
  const store = grantTables([
    staffGrant(),
    staffGrant({ id: 'member-2', principal_id: PUBLISHER }),
    ...grants,
  ]);
  store.profiles.rows.push(person(PUBLISHER), person(LEARNER));
  const student = {
    ...school,
    profile_id: LEARNER,
    first_name: 'Test',
    last_name: 'Learner',
    deleted_at: null,
  };
  Object.assign(store, {
    courses: table([
      {
        id: COURSE,
        tenant_id: TENANT,
        course_name: 'Biology',
        course_offerings: [{ ...school, is_active: true }],
      },
    ]),
    course_offerings: table([
      { id: 'offering', ...school, course_id: COURSE, is_active: true },
    ]),
    course_units: table([
      {
        id: MODULE,
        tenant_id: TENANT,
        course_id: COURSE,
        unit_name: 'Cells',
        deleted_at: null,
      },
    ]),
    students: table([
      {
        id: 'student',
        ...student,
        course_enrollments: [
          { tenant_id: TENANT, course_sections: { course_id: COURSE } },
        ],
      },
    ]),
    course_enrollments: table([
      {
        id: 'enrolment',
        tenant_id: TENANT,
        course_sections: { course_id: COURSE },
        students: student,
      },
    ]),
    course_materials: table([
      { id: MATERIAL, ...school, title: 'Audio', material_type: 'audio' },
      { id: TEXT, ...school, title: 'Transcript', material_type: 'document' },
    ]),
    lms_measurement_evidence: table([
      {
        id: MEASUREMENT,
        profile_id: 'profile-1',
        journey: 'read',
        device_model: 'cohort-phone',
        bytes: 1000n,
        passed: true,
        version_no: 1,
      },
    ]),
    lms_evidence_drafts: table([]),
    lms_discussion_policy_versions: table([]),
    lms_completion_evidence: table([]),
    lms_media_representations: table([]),
    audit_logs: table([]),
    audit_facts: table([]),
    tenant_owner_records: table([]),
    $executeRaw: () => Promise.resolve(1),
    $queryRaw: () => Promise.resolve([{ now: new Date() }]),
    $transaction: (work: (db: object) => Promise<unknown>) => work(store),
  });
  withPrincipalReads(store);
  return store as typeof store & Record<string, ReturnType<typeof table>>;
}

export interface Session {
  sub: string;
  tenant_id: string;
  actorSub?: string;
  sessionId?: string;
}

export async function recordsApp(
  store: object,
  session: () => Session,
  thrown: unknown[] = [],
): Promise<INestApplication> {
  const module = await Test.createTestingModule({
    imports: [LmsEvidenceModule],
  })
    .overrideProvider(PrismaService)
    .useValue(store)
    .overrideGuard(SupabaseGuard)
    .useValue({
      canActivate(ctx: ExecutionContext) {
        ctx.switchToHttp().getRequest<{ user: object }>().user = session();
        return true;
      },
    })
    .compile();
  const app = module.createNestApplication({ logger: false });
  app.useGlobalPipes(new BrightPathValidationPipe());
  // Sees what the global idempotency interceptor would see from a handler.
  app.useGlobalInterceptors({
    intercept: (_context, next) =>
      next.handle().pipe(tap({ error: (error) => thrown.push(error) })),
  });
  await app.init();
  return app;
}
export { namedGrant, staffGrant };
