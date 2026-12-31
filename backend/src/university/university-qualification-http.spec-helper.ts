import { ValidationPipe, type ExecutionContext } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { auditFactsTableFake } from '../audit/integrity/testing/audit-facts.spec-helper';
import { AuditService } from '../audit/audit.service';
import { requestAuthorizationSnapshot } from '../auth/request-authorization-snapshot.helper';
import { requestSnapshotReads } from '../auth/request-snapshot-prisma.spec-helper';
import { SupabaseGuard } from '../auth/supabase.guard';
import { PrismaModule } from '../prisma/prisma.module';
import { PrismaService } from '../prisma/prisma.service';
import { QUALIFICATION_APPROVERS } from './qualifications/qualification-contract';
import { UniversityModule } from './university.module';

export type Row = Record<string, unknown>;

const TENANT = 'a0000000-0000-4000-8000-00000000000a';
const SCHOOL = 'b0000000-0000-4000-8000-00000000000b';
const SIBLING = 'c0000000-0000-4000-8000-00000000000c';
const PERSON = 'd0000000-0000-4000-8000-00000000000d';
const PROGRAMME = 'e0000000-0000-4000-8000-00000000000e';
const SIBLING_PROGRAMME = 'f0000000-0000-4000-8000-00000000000f';
const STUDENT = '10000000-0000-4000-8000-000000000001';

const operators: Record<string, (value: unknown, bound: unknown) => boolean> = {
  in: (value, bound) => (bound as unknown[]).includes(value),
  equals: (value, bound) => JSON.stringify(value) === JSON.stringify(bound),
  has: (value, bound) => (value as unknown[]).includes(bound),
  isEmpty: (value, bound) => ((value as unknown[]).length === 0) === bound,
  lte: (value, bound) => (value as Date) <= (bound as Date),
  gt: (value, bound) => value !== null && (value as Date) > (bound as Date),
  not: (value, bound) => value !== bound,
  is: (value, bound) => value !== null && matches(value as Row, bound as Row),
  hasSome: (value, bound) =>
    (bound as unknown[]).some((b) => (value as unknown[]).includes(b)),
};

function matches(row: Row, where: Row = {}): boolean {
  return Object.entries(where).every(([key, condition]) => {
    if (condition === undefined) return true;
    if (key === 'AND')
      return (condition as Row[]).every((part) => matches(row, part));
    if (key === 'OR')
      return (condition as Row[]).some((part) => matches(row, part));
    if (key === 'NOT') return !matches(row, condition as Row);
    const value = row[key] ?? null;
    if (
      condition === null ||
      typeof condition !== 'object' ||
      condition instanceof Date
    )
      return value === condition;
    if (Object.keys(condition).some((k) => !(k in operators)))
      return value !== null && matches(value as Row, condition as Row);
    return Object.entries(condition).every(([operator, bound]) => {
      const holds = operators[operator];
      if (!holds) throw new Error(`unmodelled operator ${operator}`);
      return holds(value, bound);
    });
  });
}

const table = (rows: Row[]) => {
  const found = (query: { where?: Row; take?: number } = {}) =>
    rows.filter((row) => matches(row, query.where)).slice(0, query.take);
  return {
    rows,
    create: jest.fn(({ data }: { data: Row }) => {
      const row = {
        ...data,
        id: `10000000-0000-4000-8000-${String(++seq).padStart(12, '0')}`,
        created_at: new Date(),
      };
      rows.unshift(row);
      return Promise.resolve(row);
    }),
    findMany: jest.fn((query?: { where?: Row; take?: number }) =>
      Promise.resolve(found(query)),
    ),
    findFirst: jest.fn((query?: { where?: Row }) =>
      Promise.resolve(found(query)[0] ?? null),
    ),
  };
};

const schoolRow = (id: string): Row => ({
  id,
  tenant_id: TENANT,
  type: 'school',
  is_active: true,
  archived_at: null,
  parent_organization_id: null,
  schools: { tenant_id: TENANT, is_active: true },
});

let seq = 0;
const grant = (over: Row): Row => ({
  id: `grant-${String(++seq).padStart(4, '0')}`,
  tenant_id: TENANT,
  organization_id: SCHOOL,
  scope_kind: 'SCHOOL',
  principal_id: PERSON,
  role: null,
  operations: [],
  purposes: [],
  delegable: false,
  mfa_condition: 'NONE',
  status: 'ACTIVE',
  effective_from: new Date(Date.now() - 60_000),
  effective_to: null,
  ...over,
});
/** A nomination as the approver routes store it: one operation, no role. */
const nomination = (
  family: keyof typeof QUALIFICATION_APPROVERS,
  over: Row = {},
) =>
  grant({
    operations: [`school.named_approver.${QUALIFICATION_APPROVERS[family]}`],
    ...over,
  });

const programmeRow = (
  id: string,
  school: string,
  name: string,
  code: string,
): Row => ({
  id,
  tenant_id: TENANT,
  is_active: true,
  name,
  code,
  academic_departments: {
    tenant_id: TENANT,
    faculties: { tenant_id: TENANT, organization_id: school },
  },
});

export function world() {
  const reads = requestSnapshotReads({ tenantId: TENANT });
  const accessGrants = table([grant({ role: 'teacher' })]);
  const revocations = table([]);
  const userRoles = table([]);
  const prisma = {
    ...reads,
    ...auditFactsTableFake(),
    audit_logs: table([]),
    tertiary_course_versions: table([]),
    tertiary_catalogue_publications: table([]),
    session_reauth_proofs: table([
      {
        tenant_id: TENANT,
        user_id: PERSON,
        session_id: 'session-1',
        authenticated_at: new Date(),
        method: 'totp',
      },
    ]),
    learner_record_versions: table([]),
    students: table([]),
    user_roles: userRoles,
    access_grants: accessGrants,
    access_grant_revocations: revocations,
    organizations: table([schoolRow(SCHOOL), schoolRow(SIBLING)]),
    profiles: {
      ...reads.profiles,
      ...table([]),
      findFirst: jest.fn(() =>
        Promise.resolve({ status: 'active', archived_at: null }),
      ),
    },
    access_duty_conflicts: table([]),
    academic_programs: table([
      programmeRow(PROGRAMME, SCHOOL, 'Computer Science', 'BSC-CS'),
      programmeRow(SIBLING_PROGRAMME, SIBLING, 'Nursing', 'BSC-NUR'),
    ]),
    staff: table([]),
    university_qualification_policy_drafts: table([]),
    university_qualification_facts: table([]),
    university_qualification_policies: table([]),
    $executeRaw: jest.fn(() => Promise.resolve(1)),
    // No duty-conflict rule is published; every other raw read is the clock.
    $queryRaw: jest.fn((sql: unknown) =>
      Promise.resolve(
        JSON.stringify(sql).includes('access_duty_')
          ? []
          : ([{ epoch_ms: Date.now(), isolation: 'read committed' }] as Row[]),
      ),
    ),
    $transaction: jest.fn(),
  };
  prisma.$transaction.mockImplementation(
    (run: (tx: unknown) => Promise<unknown>) => run(prisma),
  );
  return {
    person: PERSON,
    prisma,
    accessGrants,
    revocations,
    userRoles,
    actingFor: {} as { actorSub?: string },
  };
}

export const ROOT = '/university/governance/qualifications';
export {
  TENANT,
  SCHOOL,
  SIBLING,
  PERSON,
  PROGRAMME,
  SIBLING_PROGRAMME,
  STUDENT,
  grant,
  nomination,
};
export async function qualificationApp(w: ReturnType<typeof world>) {
  const moduleRef = await Test.createTestingModule({
    imports: [PrismaModule, UniversityModule],
  })
    .useMocker((token) => (token === AuditService ? {} : undefined))
    .overrideProvider(PrismaService)
    .useValue(w.prisma)
    .overrideGuard(SupabaseGuard)
    .useValue({
      canActivate: async (context: ExecutionContext) => {
        const req = context.switchToHttp().getRequest<{ user: object }>();
        req.user = {
          sub: w.person,
          tenant_id: TENANT,
          sessionId: 'session-1',
          ...w.actingFor,
        };
        w.prisma.profiles.findUnique.mockResolvedValue({
          tenant_id: TENANT,
          organization_id: SCHOOL,
          status: 'active',
          updated_at: new Date(),
          must_change_password: false,
        });
        await requestAuthorizationSnapshot(w.prisma as never, req, {
          subjectId: w.person,
          sessionId: 'session-1',
        });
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
  return app;
}
