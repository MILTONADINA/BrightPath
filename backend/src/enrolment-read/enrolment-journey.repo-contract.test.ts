/**
 * Feature 96 B1230-AC1..AC3, AC6: enrol, link, and the learner is on the rosters.
 * Real controllers, guards and services on the whole migration chain; only the
 * session guard is stood in for. The attendance roster and grade cohort are read
 * through the functions their routes call.
 */
import { randomUUID } from 'node:crypto';
import {
  ValidationPipe,
  type ExecutionContext,
  type INestApplication,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import * as target from '../academic-publication/grade-target.helper';
import type { AcademicActor } from '../academic-publication/academic-publication-actor.helper';
import { approverOperation } from '../approver-grants/approver-families';
import { loadConfiguredRoster } from '../attendance/attendance-configured-session.helper';
import { AuditModule } from '../audit/audit.module';
import { SupabaseGuard } from '../auth/supabase.guard';
import { ACADEMIC_PUBLICATION_OPERATIONS } from '../common/capabilities/academic-publication.capabilities';
import { HttpExceptionFilter } from '../common/filters/http-exception.filter';
import { EnrolmentCreateModule } from '../enrolment-create/enrolment-create.module';
import { EnrollmentsClassQueriesController } from '../enrollments/enrollments-class-queries.controller';
import { EnrollmentsListsService } from '../enrollments/enrollments-lists.service';
import { EnrollmentsController } from '../enrollments/enrollments.controller';
import { EnrollmentsService } from '../enrollments/enrollments.service';
import { PrismaModule } from '../prisma/prisma.module';
import { PrismaService } from '../prisma/prisma.service';
import {
  captureBatch,
  processPendingChunk,
} from '../finance-collection/obligations/finance-obligation-batch-write.helper';
import { FinanceObligationPayerSource } from '../finance-collection/obligations/finance-obligation-payer.helper';
import {
  seedCohort,
  seedFeeVersion,
  seedLegacy,
  seedSchool,
  seedStudent,
  seedTenant,
  seedUser,
  startChainDb,
  type SeededSchool,
} from './enrolment-read-db.spec-helper';

const DAY = 86_400_000;

interface Row {
  id: string;
  student_id: string;
  status: string;
}

describe('B1230 enrol, link, roster', () => {
  let db: Awaited<ReturnType<typeof startChainDb>>;
  let prisma: PrismaService;
  let app: INestApplication;
  let tenantId: string;
  let otherTenantId: string;
  let school: SeededSchool;
  let sibling: SeededSchool;
  let cohortId: string;
  let drafter: string;
  let approver: string;
  let siblingAdmin: string;
  let member: string;
  let both: string;
  let gone: string;
  let past: string;
  let bothRow: string;
  let goneRow: string;
  let pastRow: string;
  const membershipOf = new Map<string, string>();

  async function person(): Promise<string> {
    const id = await seedUser(prisma, tenantId);
    await prisma.profiles.upsert({
      where: { id },
      create: { id, tenant_id: tenantId },
      update: { tenant_id: tenantId },
    });
    return id;
  }

  async function grant(
    principal: string,
    schoolId: string,
    role: string | null,
    operations: string[],
  ) {
    const actor = randomUUID();
    const effective_from = new Date(Date.now() - DAY);
    const intent = { intent_id: randomUUID(), request_digest: 'a'.repeat(64) };
    const scope = { tenant_id: tenantId, organization_id: schoolId };
    await prisma.$transaction(async (tx) => {
      const row = await tx.access_grants.create({
        data: {
          ...scope,
          ...intent,
          scope_kind: 'SCHOOL',
          principal_id: principal,
          role,
          operations,
          delegable: false,
          granted_by: actor,
          effective_from,
          effective_to: new Date(Date.now() + 30 * DAY),
          status: 'ACTIVE',
          grant_key: randomUUID(),
        },
        select: { id: true },
      });
      if (role !== null) return;
      await tx.access_grant_events.create({
        data: {
          ...scope,
          ...intent,
          grant_id: row.id,
          kind: 'ISSUED',
          to_version: 1,
          effective_at: effective_from,
          actor_id: actor,
          reason: 'Named by the school',
        },
      });
    });
  }

  async function schoolAdmin(s: SeededSchool): Promise<string> {
    const id = await person();
    await grant(id, s.schoolId, 'school_administrator', [
      'BP-ENROLMENT-CREATE-001',
    ]);
    await prisma.$executeRaw(Prisma.sql`
      INSERT INTO public.user_roles (user_id, tenant_id, organization_id, role)
      VALUES (${id}::uuid, ${tenantId}::uuid, ${s.schoolId}::uuid, 'admin')`);
    return id;
  }

  const send = (
    method: 'get' | 'post',
    path: string,
    user: string,
    tenant = tenantId,
  ) => {
    const test = request(app.getHttpServer())[method](path);
    test.set('x-test-user', user);
    test.set('x-test-tenant', tenant);
    test.set('Idempotency-Key', randomUUID());
    return test;
  };

  async function enrol(learnerId: string) {
    const scope = {
      organization_id: school.schoolId,
      learner_id: learnerId,
    };
    const record = await send('post', '/enrolment-prerequisites', drafter)
      .send({
        ...scope,
        prerequisite_kind: 'EXISTING_LEARNER',
        intent_id: randomUUID(),
      })
      .expect(201);
    const membership = await send('post', '/enrolment-memberships', drafter)
      .send({
        ...scope,
        cohort_version_id: cohortId,
        effective_from: '2026-01-19',
        prerequisite_record_id: (record.body as { id: string }).id,
        intent_id: randomUUID(),
      })
      .expect(201);
    membershipOf.set(learnerId, (membership.body as { id: string }).id);
  }

  async function withdraw(learnerId: string) {
    await prisma.enrolment_membership_ends.create({
      data: {
        tenant_id: tenantId,
        organization_id: school.schoolId,
        membership_id: membershipOf.get(learnerId) as string,
        ended_on: new Date('2026-03-01T00:00:00Z'),
        effective_at: new Date('2026-03-01T06:00:00Z'),
        reason_code: 'VOLUNTARY',
        intent_id: randomUUID(),
        request_digest: 'd'.repeat(64),
        actor_id: randomUUID(),
      },
    });
  }

  beforeAll(async () => {
    db = await startChainDb();
    prisma = db.prisma;
    tenantId = await seedTenant(prisma);
    otherTenantId = await seedTenant(prisma);
    school = await seedSchool(prisma, tenantId);
    sibling = await seedSchool(prisma, tenantId);
    cohortId = await seedCohort(prisma, school);
    drafter = await schoolAdmin(school);
    siblingAdmin = await schoolAdmin(sibling);
    approver = await person();
    // A named approver is a member of the school by a role grant.
    await grant(approver, school.schoolId, 'teacher', [
      'BP-ATTENDANCE-COMMIT-001',
    ]);
    await grant(approver, school.schoolId, null, [
      approverOperation('cohort_section_link'),
    ]);
    [member, both, gone, past] = [
      await seedStudent(prisma, school),
      await seedStudent(prisma, school),
      await seedStudent(prisma, school),
      await seedStudent(prisma, school),
    ];
    bothRow = await seedLegacy(prisma, school, both);
    goneRow = await seedLegacy(prisma, school, gone);
    pastRow = await seedLegacy(prisma, school, past);
    await prisma.student_enrollments.update({
      where: { id: pastRow },
      data: { status: 'withdrawn' },
    });

    const moduleRef = await Test.createTestingModule({
      imports: [PrismaModule, AuditModule, EnrolmentCreateModule],
      controllers: [EnrollmentsController, EnrollmentsClassQueriesController],
      providers: [
        {
          provide: EnrollmentsService,
          // The list routes use the lists service only.
          useFactory: (client: PrismaService) =>
            new EnrollmentsService(
              undefined as never,
              new EnrollmentsListsService(client),
              undefined as never,
              undefined as never,
              undefined as never,
            ),
          inject: [PrismaService],
        },
      ],
    })
      .overrideProvider(PrismaService)
      .useValue(prisma)
      .overrideGuard(SupabaseGuard)
      .useValue({
        canActivate: (context: ExecutionContext) => {
          const req = context.switchToHttp().getRequest<{
            headers: Record<string, string>;
            user?: object;
          }>();
          req.user = {
            sub: req.headers['x-test-user'],
            tenant_id: req.headers['x-test-tenant'],
          };
          return true;
        },
      })
      .compile();
    app = moduleRef.createNestApplication({ logger: ['error'] });
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    app.useGlobalFilters(new HttpExceptionFilter());
    await app.init();
    const policy = await send(
      'post',
      '/enrolment-prerequisite-policies',
      drafter,
    )
      .send({
        organization_id: school.schoolId,
        prerequisite_kinds: ['EXISTING_LEARNER'],
        intent_id: randomUUID(),
      })
      .expect(201);
    await send(
      'post',
      `/enrolment-prerequisite-policies/${(policy.body as { id: string }).id}/publish`,
      drafter,
    )
      .send({ organization_id: school.schoolId, intent_id: randomUUID() })
      .expect(201);
  }, 600_000);

  afterAll(async () => {
    await app?.close();
    await db.stop();
  });

  const inSection = (path: string, user = drafter, tenant = tenantId) =>
    send('get', `/enrollments/class/${school.sectionId}${path}`, user, tenant);
  const learners = (body: unknown) =>
    (body as Row[]).map((row) => row.student_id).sort();
  const listed = async () => {
    const res = await send('get', '/enrollments', drafter)
      .query({ classSectionId: school.sectionId, limit: 100 })
      .expect(200);
    return res.body as { data: Row[]; meta: { total: number } };
  };

  it('B1230-AC6 enrol, link, the learner is on the rosters', async () => {
    await enrol(member);
    await enrol(both);
    await enrol(gone);
    await enrol(past);
    // Before the link no section holds a member.
    expect(learners((await inSection('').expect(200)).body)).not.toContain(
      member,
    );

    const draft = await send(
      'post',
      `/enrolment/schools/${school.schoolId}/cohort-section-links`,
      drafter,
    )
      .send({
        intent_id: randomUUID(),
        cohort_version_id: cohortId,
        class_section_id: school.sectionId,
      })
      .expect(201);
    await send(
      'post',
      `/enrolment/schools/${school.schoolId}/cohort-section-links/${(draft.body as { id: string }).id}/publication`,
      approver,
    )
      .send({ intent_id: randomUUID() })
      .expect(201);
    await withdraw(gone);

    const everyone = [member, both, past].sort();
    await expect(
      loadConfiguredRoster(
        prisma,
        tenantId,
        school.schoolId,
        school.classId,
        new Date('2026-04-01T00:00:00Z'),
      ),
    ).resolves.toEqual(everyone);
    const actor: AcademicActor = {
      tenantId,
      organizationId: school.schoolId,
      actorId: drafter,
      roles: [],
      operation: ACADEMIC_PUBLICATION_OPERATIONS.GRADE_DRAFT_SAVE,
    };
    await expect(
      target.loadRosterLearnerIds(prisma, actor, {
        id: randomUUID(),
        classReferenceId: school.sectionId,
        subjectId: randomUUID(),
        maxValue: new Prisma.Decimal(10),
      }),
    ).resolves.toEqual(everyone);
  });

  it('B1230-AC8 the next fee run bills a placed learner once, and no one without a membership', async () => {
    const outsider = await seedStudent(prisma, school);
    const officer = {
      tenantId,
      scope: { tenantWide: false, organizationIds: [school.schoolId] },
      actorId: drafter,
    };
    const version = await seedFeeVersion(prisma, school);
    const run = async () => {
      const batch = await captureBatch(
        prisma,
        new FinanceObligationPayerSource(),
        officer,
        { fee_policy_version_id: version, intent_id: randomUUID() },
      );
      await processPendingChunk(prisma, officer, batch);
      const items = await prisma.finance_obligation_batch_items.findMany({
        where: { batch_id: batch.id },
      });
      return new Map(items.map((i) => [i.student_id, i]));
    };
    const billsOf = (learnerId: string) =>
      prisma.invoices.count({
        where: { tenant_id: tenantId, student_id: learnerId },
      });

    const first = await run();
    expect(first.get(member)).toMatchObject({
      enrollment_id: membershipOf.get(member),
      outcome: 'issued',
    });
    expect(first.has(outsider)).toBe(false);
    await expect(billsOf(member)).resolves.toBe(1);
    await expect(billsOf(outsider)).resolves.toBe(0);

    const again = await run();
    expect(again.get(member)).toMatchObject({
      refusal_reason: 'existing_obligation',
    });
    await expect(billsOf(member)).resolves.toBe(1);
  });

  it('B1230-AC1 each class list and the list of all name a member once', async () => {
    const everyone = [member, both, past].sort();
    const plain = await inSection('').expect(200);
    expect(learners(plain.body)).toEqual(everyone);
    expect(learners((await inSection('/detailed').expect(200)).body)).toEqual(
      everyone,
    );
    const all = await listed();
    expect(
      all.data.filter((r) => r.status === 'enrolled').map((r) => r.student_id),
    ).toHaveLength(3);
    expect(all.data.map((r) => r.id)).not.toContain(bothRow);
    expect(plain.body).toContainEqual(
      expect.objectContaining({
        id: membershipOf.get(member),
        status: 'enrolled',
        class_section_id: school.sectionId,
        students: expect.objectContaining({ id: member }),
      }),
    );
    const one = await send(
      'get',
      `/enrollments/student/${member}/detailed`,
      drafter,
    ).expect(200);
    expect(one.body).toEqual([
      expect.objectContaining({ id: membershipOf.get(member) }),
    ]);
    // The pages of a mixed list neither repeat nor skip a row.
    const paged: Row[] = [];
    for (let page = 1; page <= all.meta.total; page += 1) {
      const res = await send('get', '/enrollments', drafter)
        .query({ classSectionId: school.sectionId, limit: 1, page })
        .expect(200);
      paged.push(...(res.body as { data: Row[] }).data);
    }
    expect(paged.map((r) => r.id)).toEqual(all.data.map((r) => r.id));
  });

  it('B1230-AC2 a withdrawal wins; a stored withdrawn row stays listed', async () => {
    const all = await listed();
    const ids = all.data.map((r) => r.id);
    expect(ids).not.toContain(goneRow);
    expect(ids).toContain(pastRow);
    expect(all.meta.total).toBe(all.data.length);
    const stored = await send(
      'get',
      `/enrollments/student/${gone}`,
      drafter,
    ).expect(200);
    expect(stored.body).toEqual([]);
    // Nothing was moved or changed.
    await expect(
      prisma.student_enrollments.findUnique({
        where: { id: goneRow },
        select: { status: true },
      }),
    ).resolves.toEqual({ status: 'enrolled' });
  });

  it('B1230-AC3 another school and another tenant read none of them', async () => {
    await inSection('', siblingAdmin).expect(404);
    await inSection('/detailed', siblingAdmin).expect(404);
    const other = await send('get', '/enrollments', siblingAdmin).expect(200);
    expect((other.body as { data: Row[] }).data).toEqual([]);
    await send('get', `/enrollments/student/${member}`, siblingAdmin).expect(
      (res) => expect([403, 404]).toContain(res.status),
    );
    await inSection('', drafter, otherTenantId).expect(404);
  });

  it('B1230-AC7 every list says what each row is', async () => {
    const kinds = (rows: unknown) =>
      (rows as (Row & { record_kind?: string })[]).map((r) => [
        r.id,
        r.record_kind,
      ]);
    const membership = [membershipOf.get(member), 'membership'];
    const all = await listed();
    expect(kinds(all.data)).toContainEqual(membership);
    expect(kinds(all.data)).toContainEqual([pastRow, 'enrolment']);
    for (const path of [
      `/enrollments/student/${member}`,
      `/enrollments/student/${member}/detailed`,
    ]) {
      const res = await send('get', path, drafter).expect(200);
      expect(kinds(res.body)).toEqual([membership]);
    }
    for (const path of ['', '/detailed']) {
      const res = await inSection(path).expect(200);
      expect(kinds(res.body)).toContainEqual(membership);
      const stored = await inSection(`${path}?status=withdrawn`).expect(200);
      expect(kinds(stored.body)).toContainEqual([pastRow, 'enrolment']);
    }
    for (const path of ['', '/detailed']) {
      const res = await send(
        'get',
        `/enrollments/student/${past}${path}`,
        drafter,
      ).expect(200);
      expect(kinds(res.body)).toContainEqual([pastRow, 'enrolment']);
    }
  });
});
