/**
 * J071 test double shared by the registration grant specs: the real module and
 * RolesGuard over an in-memory Prisma; SupabaseGuard only says who is signed in.
 */
import {
  ValidationPipe,
  type ExecutionContext,
  type INestApplication,
  type Type,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { AuditService } from '../audit/audit.service';
import { requestSnapshotReads } from '../auth/request-snapshot-prisma.spec-helper';
import { SupabaseGuard } from '../auth/supabase.guard';
import { PrismaModule } from '../prisma/prisma.module';
import { PrismaService } from '../prisma/prisma.service';
import {
  buildTertiaryPrisma,
  matches,
  type Row,
  type Tables,
} from './university-tertiary-prisma.spec-helper';
import { UniversityModule } from './university.module';

const CAPABILITY = 'TERTIARY_REGISTRATION_SUBMIT';
export const PERSON = 'd0000000-0000-4000-8000-00000000000d';
export const SECOND = 'e0000000-0000-4000-8000-00000000000e';
export const OTHER_TENANT = 'f0000000-0000-4000-8000-00000000000f';
const uuid = (c: string) =>
  `${c.repeat(8)}-${c.repeat(4)}-4${c.repeat(3)}-8${c.repeat(3)}-${c.repeat(12)}`;
export const TENANT = uuid('1');
export const SCHOOL = uuid('2');
export const OTHER_SCHOOL = uuid('3');
export const YEAR = uuid('4');
export const LEARNER = uuid('5');
export const LEARNER_TWO = uuid('6');
export const OFF_A = uuid('a');
export const OFF_B = uuid('b');
const ACC = 'acc-1';
const AUTHORITY = 'disability_services_office';
export const PERIOD = 'tertiary-2026-s1';

export const offering = (
  id: string,
  code: string,
  over: Record<string, unknown> = {},
) => ({
  id,
  tenant_id: TENANT,
  academic_year_id: YEAR,
  semester: 1,
  is_active: true,
  organization_id: SCHOOL,
  max_enrollment: 2,
  courses: { course_code: code },
  ...over,
});

const evidence = (course: string, version = 1) => ({
  tenant_id: TENANT,
  organization_id: SCHOOL,
  student_id: LEARNER,
  course_key: course,
  achievement_version: version,
  grade_state: 'published',
  passed: true,
  transfer_equivalency_id: null,
  transfer_corrected: false,
});

export function fixture(): Tables {
  return {
    students: [LEARNER, LEARNER_TWO].map((id) => ({
      id,
      tenant_id: TENANT,
      organization_id: SCHOOL,
      current_status: 'active',
      deleted_at: null,
    })),
    tertiary_semester_links: [
      { semester_id: 'sem-1', tenant_id: TENANT, organization_id: SCHOOL },
    ],
    semesters: [
      {
        id: 'sem-1',
        tenant_id: TENANT,
        academic_year_id: YEAR,
        semester_number: 1,
        registration_start: new Date('2020-01-01'),
        add_drop_deadline: new Date('2099-12-31'),
      },
    ],
    course_offerings: [offering(OFF_A, 'MTH201'), offering(OFF_B, 'PHY201')],
    tertiary_registration_policies: [
      {
        tenant_id: TENANT,
        organization_id: SCHOOL,
        version: 1,
        load_limits: { credit: 10 },
        accommodation_authority: AUTHORITY,
        effective_from: new Date('2020-01-01'),
      },
    ],
    tertiary_catalogue_publications: [
      { tenant_id: TENANT, organization_id: SCHOOL, publication_version: 2 },
    ],
    tertiary_course_versions: [
      {
        tenant_id: TENANT,
        organization_id: SCHOOL,
        course_key: 'MTH201',
        version: 1,
        prerequisites: ['MTH101'],
        corequisites: [],
        load_units: { credit: 3 },
      },
      {
        tenant_id: TENANT,
        organization_id: SCHOOL,
        course_key: 'PHY201',
        version: 1,
        prerequisites: [],
        corequisites: [],
        load_units: { credit: 4 },
      },
    ],
    tertiary_achievement_evidence: [evidence('MTH101')],
    tertiary_prerequisite_waivers: [],
    tertiary_offering_publications: [
      {
        tenant_id: TENANT,
        organization_id: SCHOOL,
        offering_id: OFF_A,
        period_key: PERIOD,
        period_version: 1,
        slot_starts_at: new Date('2026-11-10T08:00:00Z'),
        slot_ends_at: new Date('2026-11-10T10:00:00Z'),
      },
      {
        tenant_id: TENANT,
        organization_id: SCHOOL,
        offering_id: OFF_B,
        period_key: PERIOD,
        period_version: 1,
        slot_starts_at: new Date('2026-11-10T10:00:00Z'),
        slot_ends_at: new Date('2026-11-10T12:00:00Z'),
      },
    ],
    tertiary_academic_period_versions: [
      {
        tenant_id: TENANT,
        organization_id: SCHOOL,
        period_key: PERIOD,
        version: 1,
        timezone: 'Africa/Accra',
        registration_start: new Date('2020-01-01'),
        registration_end: new Date('2099-12-30'),
        add_drop_end: new Date('2099-12-31'),
      },
    ],
    tertiary_registration_accommodations: [
      {
        id: ACC,
        tenant_id: TENANT,
        organization_id: SCHOOL,
        student_id: LEARNER,
        offering_id: OFF_A,
        policy_version: 1,
        authority: AUTHORITY,
        status: 'approved',
        approved_by: 'officer-1',
        approved_at: new Date('2026-01-01T00:00:00Z'),
        expires_at: new Date('2099-12-31T00:00:00Z'),
        consumed_aggregate_id: null,
      },
    ],
    tertiary_registration_aggregates: [],
    tertiary_registration_transitions: [],
    tertiary_course_reservations: [],
    audit_logs: [],
  };
}

export const grantRow = (over: Row = {}): Row => ({
  id: 'grant-1',
  tenant_id: TENANT,
  organization_id: SCHOOL,
  scope_kind: 'SCHOOL',
  principal_id: PERSON,
  role: null,
  operations: [CAPABILITY],
  purposes: [],
  delegable: false,
  mfa_condition: 'NONE',
  status: 'ACTIVE',
  effective_from: new Date('2020-01-01T00:00:00Z'),
  effective_to: null,
  ...over,
});

/** The grant-store reads use `has`, `AND` and `isEmpty`, which the tertiary double does not model. */
const holds = (row: Row, where: Row = {}): boolean =>
  Object.entries(where).every(([key, condition]) => {
    if (condition === undefined) return true;
    if (key === 'AND') return (condition as Row[]).every((c) => holds(row, c));
    if (key === 'OR') return (condition as Row[]).some((c) => holds(row, c));
    const value = row[key] ?? null;
    const c = condition;
    if (c && typeof c === 'object' && 'has' in c)
      return (value as unknown[]).includes(c.has);
    if (c && typeof c === 'object' && 'in' in c)
      return (c.in as unknown[]).includes(value);
    if (c && typeof c === 'object' && !(c instanceof Date)) return true;
    return matches(row, { [key]: condition });
  });

const table = (rows: Row[]) => {
  const found = (q: { where?: Row; take?: number } = {}) =>
    rows.filter((r) => holds(r, q.where)).slice(0, q.take);
  return {
    rows,
    findMany: (q?: { where?: Row; take?: number }) => Promise.resolve(found(q)),
    findFirst: (q?: { where?: Row }) => Promise.resolve(found(q)[0] ?? null),
  };
};

export function world(session: {
  proven: boolean;
  actor?: string;
  roles?: string[];
  /** The labels apply to the whole tenant, as exam publication needs. */
  tenantWide?: boolean;
}) {
  const tables = fixture();
  const base = buildTertiaryPrisma(tables);
  const actor = session.actor ?? PERSON;
  const live = { proven: session.proven, onLock: () => {} };
  const elevation = () =>
    live.proven
      ? [{ factor_id: 'factor-1', elevated_at: new Date(), principal_epoch: 1 }]
      : [];
  const reads = requestSnapshotReads({
    tenantId: TENANT,
    elevations: session.proven ? elevation() : [],
    verifiedFactor: true,
    roles: (session.roles ?? []).map((role) => ({
      role,
      tenant_id: TENANT,
      organization_id: session.tenantWide ? null : SCHOOL,
    })),
  });
  const school = (id: string): Row => ({
    id,
    tenant_id: TENANT,
    type: 'school',
    is_active: true,
    archived_at: null,
    parent_organization_id: null,
    schools: { tenant_id: TENANT, is_active: true },
  });
  // A named grant counts only for a staff member of the school.
  const staff = (principal: string) =>
    grantRow({
      id: `staff-${principal}`,
      principal_id: principal,
      role: 'teacher',
      operations: [],
    });
  const grants = table([staff(PERSON), staff(SECOND)]);
  const revocations = table([]);
  const stored: Row = {
    user_roles: reads.user_roles,
    access_grants: grants,
    access_grant_revocations: revocations,
    organizations: table([school(SCHOOL), school(OTHER_SCHOOL)]),
    profiles: {
      ...reads.profiles,
      findFirst: () => Promise.resolve({ status: 'active', archived_at: null }),
    },
  };
  const within = (tx: object) =>
    new Proxy(tx as Record<string, unknown>, {
      get: (target, name: string) => {
        if (name === '$queryRaw')
          return (strings: unknown) => {
            const sql = JSON.stringify(strings);
            if (sql.includes('auth_mfa_elevations'))
              return Promise.resolve(elevation());
            if (sql.includes('FOR UPDATE')) live.onLock();
            return Promise.resolve([]);
          };
        return name in stored ? stored[name] : target[name];
      },
    });
  const prisma = new Proxy(base, {
    get: (target, name: string) => {
      if (name === '$transaction')
        return (fn: (tx: unknown) => Promise<unknown>, options?: object) =>
          base.$transaction((tx) => fn(within(tx)), options);
      if (name in stored) return stored[name];
      return name in reads ? reads[name as keyof typeof reads] : target[name];
    },
  });
  return { tables, prisma, grants, revocations, live, actor };
}

export async function bootstrap(
  session: Parameters<typeof world>[0] = { proven: true },
  user: object = {},
  more: { overrides?: [unknown, unknown][]; modules?: Type[] } = {},
): Promise<{ app: INestApplication; w: ReturnType<typeof world> }> {
  const w = world(session);
  const builder = Test.createTestingModule({
    imports: [PrismaModule, UniversityModule, ...(more.modules ?? [])],
  });
  for (const [token, value] of more.overrides ?? []) {
    builder.overrideProvider(token).useValue(value);
  }
  const moduleRef = await builder
    .useMocker((token) => (token === AuditService ? {} : undefined))
    .overrideProvider(PrismaService)
    .useValue(w.prisma)
    .overrideGuard(SupabaseGuard)
    .useValue({
      canActivate: (context: ExecutionContext) => {
        context.switchToHttp().getRequest<{ user: object }>().user = {
          sub: w.actor,
          tenant_id: TENANT,
          sessionId: 'session-1',
          ...user,
        };
        return true;
      },
    })
    .compile();
  const app = moduleRef.createNestApplication({ logger: false });
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  await app.init();
  return { app, w };
}
