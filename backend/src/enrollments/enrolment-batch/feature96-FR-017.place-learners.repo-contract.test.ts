/**
 * Feature 96 FR-017 on a real database: the enrolment batch route, the real
 * school-capability guard, grant rows and PrismaService, on the whole migration
 * chain (PGlite). Authentication is a fixture guard. PGlite serves ONE
 * connection, so two commits sent together run one after the other: nothing
 * here proves behaviour under true concurrency.
 */
import { randomUUID } from 'node:crypto';
import { type ExecutionContext, type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AuditService } from '../../audit/audit.service';
import type { AuthenticatedRequest } from '../../auth/authenticated-request.interface';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { BrightPathValidationPipe } from '../../common/validation/brightpath-validation.pipe';
import { EnrolmentPolicyController } from '../../enrolment-create/enrolment-policy.controller';
import { EnrolmentPolicyService } from '../../enrolment-create/enrolment-policy.service';
import { EnrolmentPrerequisiteController } from '../../enrolment-create/enrolment-prerequisite.controller';
import { EnrolmentPrerequisiteService } from '../../enrolment-create/enrolment-prerequisite.service';
import {
  seedCohort,
  seedSchool,
  seedStudent,
  seedTenant,
  seedUser,
  startChainDb,
  type SeededSchool,
} from '../../enrolment-read/enrolment-read-db.spec-helper';
import { PrismaService } from '../../prisma/prisma.service';
import { EnrolmentBatchController } from './enrolment-batch.controller';
import { EnrolmentBatchService } from './enrolment-batch.service';

const KIND = 'EXISTING_LEARNER_RECORD';

describe('feature-96 FR-017 place learners on the migration chain', () => {
  let db: Awaited<ReturnType<typeof startChainDb>>;
  let prisma: PrismaService;
  let app: INestApplication;
  let school: SeededSchool;
  let actor: string;
  let session: NonNullable<AuthenticatedRequest['user']>;

  const post = (path: string, body: object) =>
    request(app.getHttpServer()).post(path).send(body);

  beforeAll(async () => {
    db = await startChainDb();
    prisma = db.prisma;
    const tenant = await seedTenant(prisma);
    school = await seedSchool(prisma, tenant);
    actor = await seedUser(prisma, tenant);
    session = { sub: actor, tenant_id: tenant, email: 'admin@example.test' };
    await prisma.access_grants.create({
      data: {
        tenant_id: tenant,
        scope_kind: 'SCHOOL',
        organization_id: school.schoolId,
        principal_id: actor,
        operations: ['BP-ENROLMENT-BATCH-001'],
        role: 'school_administrator',
        status: 'ACTIVE',
        effective_from: new Date(Date.now() - 86_400_000),
        granted_by: randomUUID(),
        intent_id: randomUUID(),
        request_digest: 'a'.repeat(64),
        grant_key: randomUUID().replace(/-/g, '').padEnd(64, '0'),
      },
    });

    const module = await Test.createTestingModule({
      controllers: [
        EnrolmentBatchController,
        EnrolmentPolicyController,
        EnrolmentPrerequisiteController,
      ],
      providers: [
        EnrolmentBatchService,
        EnrolmentPolicyService,
        EnrolmentPrerequisiteService,
        AuditService,
        { provide: PrismaService, useValue: prisma },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({
        canActivate: (context: ExecutionContext) => {
          context.switchToHttp().getRequest<AuthenticatedRequest>().user =
            session;
          return true;
        },
      })
      .compile();
    app = module.createNestApplication();
    app.useGlobalPipes(new BrightPathValidationPipe());
    await app.init();

    const draft = await post('/enrolment-prerequisite-policies', {
      organization_id: school.schoolId,
      prerequisite_kinds: [KIND],
      intent_id: randomUUID(),
    });
    expect(draft.status).toBe(201);
    const published = await post(
      `/enrolment-prerequisite-policies/${draft.body.id}/publish`,
      { organization_id: school.schoolId, intent_id: randomUUID() },
    );
    expect(published.body.status).toBe('published');
  }, 600_000);

  afterAll(async () => {
    await app?.close();
    await db?.stop();
  });

  const learners = async (count: number) => {
    const ids: string[] = [];
    for (let i = 0; i < count; i += 1)
      ids.push(await seedStudent(prisma, school));
    return prisma.students.findMany({
      where: { tenant_id: school.tenantId, id: { in: ids } },
      select: { id: true, admission_number: true },
      orderBy: { admission_number: 'asc' },
      take: count,
    });
  };

  async function validate(
    cohort: string,
    pupils: Awaited<ReturnType<typeof learners>>,
  ) {
    const intent = randomUUID();
    const created = await post('/enrolment-batches', {
      organization_id: school.schoolId,
      cohort_version_id: cohort,
      effective_from: '2026-01-05',
      intent_id: intent,
      items: pupils.map((p) => ({
        item_id: randomUUID(),
        learner_id: p.id,
        learner_number: p.admission_number,
      })),
    });
    expect(created.status).toBe(201);
    const id = String(created.body.batch_id);
    return {
      commit: () =>
        post(`/enrolment-batches/${id}/commit`, { intent_id: intent }),
      outcomes: async () =>
        (
          await prisma.learner_batch_items.findMany({
            where: { tenant_id: school.tenantId, batch_id: id },
            select: { outcome: true, error_code: true },
            orderBy: { item_index: 'asc' },
            take: 100,
          })
        ).map((i) => [i.outcome, i.error_code]),
    };
  }

  const written = async (learnerIds: string[]) => ({
    records: await prisma.enrolment_prerequisite_records.findMany({
      where: { tenant_id: school.tenantId, learner_id: { in: learnerIds } },
      take: 100,
    }),
    memberships: await prisma.enrolment_memberships.findMany({
      where: { tenant_id: school.tenantId, learner_id: { in: learnerIds } },
      take: 100,
    }),
  });

  const recordAudit = (recordId: string) =>
    prisma.audit_logs.findFirst({
      where: { tenant_id: school.tenantId, resource_id: recordId },
      select: {
        action: true,
        resource_type: true,
        school_id: true,
        user_id: true,
        status: true,
        changes: true,
      },
    });

  it('writes one record and one membership per item, with the single route audit row, once', async () => {
    const pupils = await learners(2);
    const ids = pupils.map((p) => p.id);
    const batch = await validate(await seedCohort(prisma, school), pupils);
    expect((await batch.commit()).status).toBe(200);
    expect(await batch.outcomes()).toEqual([
      ['committed', null],
      ['committed', null],
    ]);
    const { records, memberships } = await written(ids);
    expect(records.map((r) => r.prerequisite_kind)).toEqual([KIND, KIND]);
    expect(memberships).toHaveLength(2);
    for (const record of records) {
      const membership = memberships.find(
        (m) => m.learner_id === record.learner_id,
      );
      expect(record.consumed_by_membership_id).toBe(membership?.id);
      expect(membership?.prerequisite_record_id).toBe(record.id);
    }

    // The single route's record leaves the same audit row.
    const [other] = await learners(1);
    const single = await post('/enrolment-prerequisites', {
      organization_id: school.schoolId,
      learner_id: other.id,
      prerequisite_kind: KIND,
      intent_id: randomUUID(),
    });
    expect(single.status).toBe(201);
    const fromBatch = await recordAudit(records[0].id);
    expect(fromBatch).not.toBeNull();
    expect(fromBatch).toEqual(await recordAudit(String(single.body.id)));

    // A second commit answers the finished batch and writes nothing.
    expect((await batch.commit()).status).toBe(200);
    expect(await written(ids)).toEqual({ records, memberships });
    // A new batch for the same learners, into another class, places nobody.
    const again = await validate(await seedCohort(prisma, school), pupils);
    await again.commit();
    expect((await again.outcomes()).map(([, code]) => code)).toEqual([
      'ENROLMENT_DUPLICATE_ACTIVE',
      'ENROLMENT_DUPLICATE_ACTIVE',
    ]);
    expect(await written(ids)).toEqual({ records, memberships });
  });

  it('places a learner once when two validated batches are committed together', async () => {
    const pupils = await learners(1);
    const first = await validate(await seedCohort(prisma, school), pupils);
    const second = await validate(await seedCohort(prisma, school), pupils);
    await Promise.all([first.commit(), second.commit()]);
    const codes = [
      ...(await first.outcomes()),
      ...(await second.outcomes()),
    ].map(([outcome, code]) => `${outcome}:${code ?? ''}`);
    expect(codes.sort()).toEqual([
      'committed:',
      'conflicted:ENROLMENT_DUPLICATE_ACTIVE',
    ]);
    const { records, memberships } = await written([pupils[0].id]);
    expect([records.length, memberships.length]).toEqual([1, 1]);
  });

  it('leaves no record when the membership is refused after it was written', async () => {
    const pupils = await learners(1);
    const batch = await validate(await seedCohort(prisma, school), pupils);
    await prisma.students.update({
      where: { id: pupils[0].id },
      data: { current_status: 'withdrawn' },
    });
    const audits = () =>
      prisma.audit_logs.count({
        where: {
          tenant_id: school.tenantId,
          resource_type: 'EnrolmentPrerequisiteRecord',
        },
      });
    const before = await audits();
    await batch.commit();
    expect(await batch.outcomes()).toEqual([
      ['conflicted', 'ENROLMENT_PREREQUISITE_NOT_AUTHORIZED'],
    ]);
    // The record and its audit row went back with the transaction.
    expect(await audits()).toBe(before);
    expect(await written([pupils[0].id])).toEqual({
      records: [],
      memberships: [],
    });
  });

  it('answers a full class with its own code and keeps only the seated learner', async () => {
    const pupils = await learners(2);
    const cohort = await seedCohort(prisma, school);
    await prisma.$executeRawUnsafe(
      'ALTER TABLE public.academic_cohort_versions DISABLE TRIGGER USER',
    );
    await prisma.academic_cohort_versions.update({
      where: { id: cohort },
      data: { capacity: 1 },
    });
    await prisma.$executeRawUnsafe(
      'ALTER TABLE public.academic_cohort_versions ENABLE TRIGGER USER',
    );
    const batch = await validate(cohort, pupils);
    await batch.commit();
    expect(await batch.outcomes()).toEqual([
      ['committed', null],
      ['conflicted', 'ENROLMENT_COHORT_FULL'],
    ]);
    const { records, memberships } = await written(pupils.map((p) => p.id));
    expect([records.length, memberships.length]).toEqual([1, 1]);
  });
});
