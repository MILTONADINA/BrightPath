/**
 * Feature 03 FR-012, FR-017, FR-018, feature 62 SR-002, SR-009, SR-011 and
 * feature 63 FR-013 on the migrated database, over HTTP. Replaced:
 * authentication only. The guards' grant sources, the acting school, the
 * approver reader, the services and the database are the real ones.
 */
import { randomUUID } from 'node:crypto';
import {
  type ExecutionContext,
  type INestApplication,
  Logger,
  ValidationPipe,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { ParticipationDefinitionLifecycleModule } from '../analytics/participation-definition-lifecycle.module';
import { approverOperation } from '../approver-grants/approver-families';
import { SupabaseGuard } from '../auth/supabase.guard';
import { HttpExceptionFilter } from '../common/filters/http-exception.filter';
import { DepartmentMembershipModule } from '../departments/school-records/department-membership.module';
import { startSchoolRecordDb } from '../departments/school-records/school-record-pglite.spec-helper';
import {
  W,
  seedWorld,
  uuid,
} from '../departments/school-records/school-record-world.spec-helper';
import { SubjectAssignmentModule } from '../hod/subject-assignments/subject-assignment.module';
import { MilestoneDefinitionModule } from '../institution/services/milestone-definitions/milestone-definition.module';
import { PrismaService } from '../prisma/prisma.service';
import { LearnerRecordsModule } from '../students/learner-records/learner-records.module';

jest.setTimeout(300_000);

const TEAM = uuid(95);
const DERIVED_ELSEWHERE = uuid(53);
const DAY = 86_400_000;

let db: Awaited<ReturnType<typeof startSchoolRecordDb>>;
let app: INestApplication;

/** Seeding bypasses the append-only and issue triggers; requests do not. */
async function seeding(work: () => Promise<unknown>) {
  await db.prisma.$executeRawUnsafe("SET session_replication_role = 'replica'");
  await work();
  await db.prisma.$executeRawUnsafe("SET session_replication_role = 'origin'");
}

let grants = 0;
const grant = (
  principal: string,
  data: {
    operations: string[];
    role?: 'teacher';
    school?: string;
    endedAt?: Date;
  },
) =>
  db.prisma.access_grants.create({
    data: {
      tenant_id: W.tenant,
      organization_id: data.school ?? W.schoolA,
      scope_kind: 'SCHOOL',
      principal_id: principal,
      role: data.role ?? null,
      delegable: false,
      operations: data.operations,
      effective_from: new Date(Date.now() - 10 * DAY),
      effective_to: data.endedAt ?? new Date(Date.now() + 10 * DAY),
      status: 'ACTIVE',
      granted_by: W.otherUser,
      intent_id: randomUUID(),
      request_digest: 'synthetic',
      grant_key: `synthetic-${grants++}`,
    },
  });

beforeAll(async () => {
  jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  db = await startSchoolRecordDb();
  await seeding(async () => {
    await seedWorld(db.prisma);
    for (const organization_id of [W.schoolA, W.schoolB])
      await db.prisma.schools.create({
        data: { tenant_id: W.tenant, organization_id, name: 'School' },
      });
    await db.prisma.sports_teams.create({
      data: { id: TEAM, tenant_id: W.tenant, name: 'Lions', sport: 'football' },
    });
    await db.prisma.subjects.create({
      data: {
        id: DERIVED_ELSEWHERE,
        tenant_id: W.tenant,
        name: 'Sibling only subject',
        code: 'SIB',
        source_organization_id: W.schoolB,
      },
    });
    await db.prisma.profiles.upsert({
      where: { id: W.approverUser },
      create: { id: W.approverUser, tenant_id: W.tenant, status: 'active' },
      update: {},
    });
    await db.prisma.user_roles.create({
      data: {
        user_id: W.approverUser,
        tenant_id: W.tenant,
        organization_id: W.schoolA,
        role: 'teacher',
      },
    });
    for (const person of [W.drafterUser, W.approverUser])
      await grant(person, {
        role: 'teacher',
        operations: ['BP-GRADE-DRAFT-001'],
      });
  });

  const builder = Test.createTestingModule({
    imports: [
      DepartmentMembershipModule,
      SubjectAssignmentModule,
      MilestoneDefinitionModule,
      LearnerRecordsModule,
      ParticipationDefinitionLifecycleModule,
    ],
  })
    .overrideProvider(PrismaService)
    .useValue(db.prisma)
    .overrideGuard(SupabaseGuard)
    .useValue({
      canActivate: (context: ExecutionContext) => {
        const req = context.switchToHttp().getRequest<{
          headers: Record<string, string>;
          user: object;
        }>();
        const sub = req.headers['x-person'];
        req.user = { sub, userId: sub, tenant_id: W.tenant };
        return true;
      },
    });
  app = (await builder.compile()).createNestApplication();
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  app.useGlobalFilters(new HttpExceptionFilter());
  await app.init();
});

afterAll(async () => {
  await app?.close();
  await db?.stop();
  jest.restoreAllMocks();
});

const server = () => app.getHttpServer() as Parameters<typeof request>[0];
const post = (person: string, url: string, body: object) =>
  request(server()).post(url).set('x-person', person).send(body);
const get = (person: string, url: string) =>
  request(server()).get(url).set('x-person', person);

interface Family {
  family: string;
  /** The named grant drafting needs; none: drafting needs the nomination. */
  capability: string | null;
  draftUrl: string;
  publishUrl: (versionId: string) => string;
  listUrl: string;
  body: () => Record<string, unknown>;
  id: (body: Record<string, unknown>) => string;
}

const school = (
  family: string,
  capability: string,
  base: string,
  content: Record<string, unknown>,
): Family => {
  const url = `${base}/versions`;
  return {
    family,
    capability,
    draftUrl: url,
    listUrl: url,
    publishUrl: (id) => `${url}/${id}/publication`,
    body: () => ({
      intent_id: randomUUID(),
      effective_from: '2026-01-01T00:00:00.000Z',
      reason: 'Synthetic',
      ...content,
    }),
    id: (body) => body.id as string,
  };
};

const learner = (
  family: string,
  capability: string,
  content: Record<string, unknown>,
): Family => {
  const url = `/learner-records/${family}/versions`;
  return {
    family,
    capability,
    draftUrl: url,
    listUrl: url,
    publishUrl: (id) => `${url}/${id}/publication`,
    body: () => ({
      intent_id: randomUUID(),
      student_id: W.studentA,
      ...content,
    }),
    id: (body) => body.version_id as string,
  };
};

const participation: Family = {
  family: 'analytics.participation_definition',
  capability: null,
  draftUrl: `/analytics/participation/definition-drafts?schoolId=${W.schoolA}`,
  listUrl: `/analytics/participation/definition-drafts?schoolId=${W.schoolA}`,
  publishUrl: (id) =>
    `/analytics/participation/definition-drafts/${id}/publication?schoolId=${W.schoolA}`,
  body: () => ({
    intent_id: randomUUID(),
    reason: 'Synthetic',
    evidence_ref: 'minute-1',
    evidence_provenance: 'school records',
    code: 'attendance_rate',
    inputs: ['materials_opened'],
    window_days: 30,
    formula_ref: 'raw_count_sum',
    permitted_use: 'Support planning',
    effective_from: new Date(Date.now() + DAY).toISOString(),
  }),
  id: (body) => body.draftId as string,
};

const FAMILIES: Family[] = [
  school(
    'staff_department',
    'department.manage',
    `/staffing/schools/${W.schoolA}/department-memberships`,
    { staff_id: W.member, department_id: W.deptA },
  ),
  school(
    'staff_subject_assignment',
    'staffing.subject_assignment.version.draft',
    `/staffing/schools/${W.schoolA}/subject-assignments`,
    { staff_id: W.member, subject_id: W.subject },
  ),
  school(
    'developmental_milestone',
    'institution.milestone_definition.version.draft',
    `/institution/schools/${W.schoolA}/pre-primary/milestone-definitions`,
    {
      domain: 'motor',
      milestone_name: 'Hops on one foot',
      age_range_months_min: 36,
      age_range_months_max: 48,
      indicators: ['Three hops'],
    },
  ),
  learner('student-achievement', 'activity.result.record', {
    achievement: {
      achievement_type: 'sport',
      title: 'Relay',
      achievement_date: '2026-03-01',
    },
  }),
  learner('student-certificate', 'learner.certificate_record.version.draft', {
    certificate: { certificate_type: 'completion', title: 'Term one' },
  }),
  learner('sports-team-membership', 'activity.participation.record', {
    membership: { team_id: TEAM, position: 'Keeper' },
  }),
  participation,
];

describe.each(FAMILIES.map((f) => [f.family, f] as const))(
  'drafting and publishing %s',
  (family, route) => {
    const authority = () =>
      route.capability ?? approverOperation(family as never);
    const only = async (data?: { school?: string; endedAt?: Date }) =>
      seeding(async () => {
        await db.prisma.access_grants.deleteMany({
          where: { tenant_id: W.tenant, role: null },
        });
        await grant(W.approverUser, {
          operations: [approverOperation(family as never)],
        });
        if (data)
          await grant(W.drafterUser, { operations: [authority()], ...data });
      });
    const draft = () => post(W.drafterUser, route.draftUrl, route.body());

    it.each([
      ['no grant', undefined],
      ["another school's grant", { school: W.schoolB }],
      ['an ended grant', { endedAt: new Date(Date.now() - DAY) }],
    ])('refuses a draft with %s', async (_name, data) => {
      await only(data);
      const res = await draft();
      expect([res.status, res.text]).toEqual([403, expect.any(String)]);
    });

    it('admits the grant holder, refuses the own publication and lets the named second person publish', async () => {
      await only({});
      // The drafter is nominated too: only the own-draft rule refuses below.
      if (route.capability)
        await seeding(() =>
          grant(W.drafterUser, {
            operations: [approverOperation(family as never)],
          }),
        );
      const drafted = await draft();
      expect(drafted.text).not.toContain('error');
      expect(drafted.status).toBe(201);
      const url = route.publishUrl(
        route.id(drafted.body as Record<string, unknown>),
      );
      const evidence = () =>
        route.capability
          ? { intent_id: randomUUID() }
          : {
              intent_id: randomUUID(),
              reason: 'Checked',
              evidence_ref: 'minute-2',
              evidence_provenance: 'school records',
            };
      const own = await post(W.drafterUser, url, evidence());
      expect([own.status, own.text]).toEqual([
        403,
        expect.stringContaining('SELF'),
      ]);
      const second = await post(W.approverUser, url, evidence());
      expect(second.text).not.toContain('error');
      expect(second.status).toBe(201);
    });
  },
);

type Listed = {
  data: {
    version_id?: string;
    id?: string;
    published_at: string | null;
    drafted_by_name?: string;
    record_id?: string;
    in_force?: { version: number; content?: object; payload?: object };
  }[];
};

describe('what the second person is shown, and a revocation', () => {
  const nominate = (capability: string, family: string) =>
    seeding(async () => {
      await db.prisma.access_grants.deleteMany({
        where: { tenant_id: W.tenant, role: null },
      });
      await grant(W.drafterUser, { operations: [capability] });
      await grant(W.approverUser, {
        operations: [approverOperation(family as never)],
      });
    });

  it('LR-AC-10 names the drafter and the version in force, and takes a revocation with a reason', async () => {
    const route = FAMILIES[3];
    await nominate('activity.result.record', route.family);
    const list = async () =>
      (await get(W.approverUser, route.listUrl).expect(200)).body as Listed;
    const published = (await list()).data.find((r) => r.published_at);
    const revoke = {
      intent_id: randomUUID(),
      student_id: W.studentA,
      record_id: published!.record_id,
      base_version: 1,
      action: 'REVOKE',
    };
    await post(W.drafterUser, route.draftUrl, revoke).expect(400);
    await post(W.drafterUser, route.draftUrl, {
      ...revoke,
      reason: 'Entered for the wrong learner',
    }).expect(201);
    const pending = (await list()).data.find((r) => !r.published_at);
    expect(pending?.drafted_by_name).toBe('Synthetic Person');
    expect(pending?.in_force).toMatchObject({
      version: 1,
      content: { title: 'Relay', achievement_date: '2026-03-01' },
    });
  });

  it('SR-AC14 names the drafter and the version in force of a school record', async () => {
    const route = FAMILIES[0];
    await nominate('department.manage', route.family);
    await post(W.drafterUser, route.draftUrl, {
      ...route.body(),
      role_in_dept: 'Head',
    }).expect(201);
    const listed = (await get(W.approverUser, route.listUrl).expect(200))
      .body as Listed;
    const pending = listed.data.find((r) => !r.published_at);
    expect(pending?.drafted_by_name).toBe('Synthetic Person');
    expect(pending?.in_force).toMatchObject({
      version_no: 1,
      payload: { staff_id: W.member, role_in_dept: null },
    });
  });

  it('SR-002 refuses a holder of department.manage alone for a subject assignment', async () => {
    const route = FAMILIES[1];
    await nominate('department.manage', route.family);
    await post(W.drafterUser, route.draftUrl, route.body()).expect(403);
  });

  it('SR-002 refuses publication by the person assigned, though named approver', async () => {
    const route = FAMILIES[1];
    await nominate('staffing.subject_assignment.version.draft', route.family);
    await seeding(async () => {
      // The assigned person signs in to the school like any approver.
      await db.prisma.profiles.upsert({
        where: { id: W.memberUser },
        create: { id: W.memberUser, tenant_id: W.tenant, status: 'active' },
        update: {},
      });
      await db.prisma.user_roles.create({
        data: {
          user_id: W.memberUser,
          tenant_id: W.tenant,
          organization_id: W.schoolA,
          role: 'teacher',
        },
      });
      await grant(W.memberUser, {
        role: 'teacher',
        operations: ['BP-GRADE-DRAFT-001'],
      });
    });
    await seeding(() =>
      grant(W.memberUser, {
        operations: [approverOperation(route.family as never)],
      }),
    );
    const drafted = await post(W.drafterUser, route.draftUrl, route.body());
    expect(drafted.status).toBe(201);
    const own = await post(
      W.memberUser,
      route.publishUrl(route.id(drafted.body as Record<string, unknown>)),
      { intent_id: randomUUID() },
    );
    expect([own.status, own.text]).toEqual([
      403,
      expect.stringContaining('SELF'),
    ]);
  });

  it("SR-AC15 neither offers nor assigns a subject another school's version wrote", async () => {
    const route = FAMILIES[1];
    await nominate('staffing.subject_assignment.version.draft', route.family);
    const offered = await get(
      W.drafterUser,
      '/school-records/choices?kind=subject',
    ).expect(200);
    expect(offered.text).toContain(W.subject);
    expect(offered.text).not.toContain(DERIVED_ELSEWHERE);
    await post(W.drafterUser, route.draftUrl, {
      ...route.body(),
      subject_id: DERIVED_ELSEWHERE,
    }).expect(404);
  });
});
