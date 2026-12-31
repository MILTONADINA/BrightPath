/**
 * Feature 96 FR-019: the school's onboarding batches over HTTP, through the
 * real controller, the real school-capability guard, grant rows and
 * PrismaService on the whole migration chain. Authentication is a fixture guard.
 */
import { randomUUID } from 'node:crypto';
import { type ExecutionContext, type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { AuthenticatedRequest } from '../../auth/authenticated-request.interface';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { BrightPathValidationPipe } from '../../common/validation/brightpath-validation.pipe';
import {
  seedCohort,
  seedMembership,
  seedSchool,
  seedStudent,
  seedTenant,
  seedUser,
  startChainDb,
  type SeededSchool,
} from '../../enrolment-read/enrolment-read-db.spec-helper';
import { PrismaService } from '../../prisma/prisma.service';
import { LearnerBatchListController } from './learner-batch-list.controller';
import { LearnerBatchListService } from './learner-batch-list.service';

type Session = NonNullable<AuthenticatedRequest['user']>;
const sessions = new Map<string, Session>();
const LIST = '/enrollments/batches';
// The page cursor is signed; a test key stands in for the deployed one.
process.env.ENCRYPTION_KEY = 'learner-batch-list-test-key';

describe('feature-96 FR-019 the onboarding batches of one school', () => {
  let db: Awaited<ReturnType<typeof startChainDb>>;
  let prisma: PrismaService;
  let app: INestApplication;
  let school: SeededSchool;
  let sibling: SeededSchool;
  let foreign: SeededSchool;
  let older: string;
  let newer: string;

  const grant = (
    principalId: string,
    s: SeededSchool,
    effectiveTo: Date | null = null,
  ) =>
    prisma.access_grants.create({
      data: {
        tenant_id: s.tenantId,
        scope_kind: 'SCHOOL',
        organization_id: s.schoolId,
        principal_id: principalId,
        operations: ['BP-LEARNER-ONBOARD-BATCH-001'],
        role: 'school_administrator',
        status: 'ACTIVE',
        effective_from: new Date(Date.now() - 10 * 86_400_000),
        effective_to: effectiveTo,
        granted_by: randomUUID(),
        intent_id: randomUUID(),
        request_digest: 'a'.repeat(64),
        grant_key: randomUUID().replace(/-/g, '').padEnd(64, '0'),
      },
    });

  async function person(
    name: string,
    tenantId: string,
    schools: SeededSchool[],
    effectiveTo: Date | null = null,
  ) {
    const sub = await seedUser(prisma, tenantId);
    for (const s of schools) await grant(sub, s, effectiveTo);
    sessions.set(name, {
      sub,
      tenant_id: tenantId,
      email: `${name}@example.test`,
    });
    return sub;
  }

  /** A finished onboarding batch that created `learners`, plus one refused row. */
  async function batch(
    s: SeededSchool,
    createdBy: string,
    createdAt: string,
    learners: string[],
    operation = 'learner-onboard',
  ) {
    const created = await prisma.learner_batches.create({
      data: {
        tenant_id: s.tenantId,
        organization_id: s.schoolId,
        operation,
        academic_year_id: s.yearId,
        ...(operation === 'enrolment'
          ? {
              cohort_version_id: await seedCohort(prisma, s),
              effective_from: new Date('2026-01-05'),
            }
          : {}),
        created_by: createdBy,
        created_at: new Date(createdAt),
        intent_id: randomUUID(),
        idempotency_key: randomUUID(),
        request_fingerprint: 'a'.repeat(64),
        total_items: learners.length + 1,
        committed_count: learners.length,
        rejected_count: 1,
        state: 'completed_with_failures',
      },
      select: { id: true },
    });
    await prisma.learner_batch_items.createMany({
      data: [...learners, null].map((student_id, index) => ({
        tenant_id: s.tenantId,
        organization_id: s.schoolId,
        batch_id: created.id,
        item_index: index,
        item_id: randomUUID(),
        learner_number: `LN-${created.id.slice(0, 8)}-${index}`,
        first_name: 'Secretname',
        last_name: 'Secretfamily',
        requested_status: 'enrolled',
        student_id,
        effect_id: student_id ? randomUUID() : null,
        outcome: student_id ? 'committed' : 'rejected',
        error_code: student_id ? null : 'FIELDS_REQUIRED',
      })),
    });
    return created.id;
  }

  beforeAll(async () => {
    db = await startChainDb();
    prisma = db.prisma;
    const tenant = await seedTenant(prisma);
    school = await seedSchool(prisma, tenant);
    sibling = await seedSchool(prisma, tenant);
    foreign = await seedSchool(prisma, await seedTenant(prisma));
    const admin = await person('admin', tenant, [school]);
    await person('second', tenant, [school]);
    await person('sibling', tenant, [sibling]);
    await person('ended', tenant, [school], new Date(Date.now() - 86_400_000));
    await person('nobody', tenant, []);
    await person('both', tenant, [school, sibling]);
    await person('foreign', foreign.tenantId, [foreign]);

    const [amina, baraka, chege] = [
      await seedStudent(prisma, school),
      await seedStudent(prisma, school),
      await seedStudent(prisma, school),
    ];
    older = await batch(school, admin, '2026-02-01T08:00:00Z', [amina, baraka]);
    newer = await batch(school, admin, '2026-03-01T08:00:00Z', [chege]);
    await batch(school, admin, '2026-04-01T08:00:00Z', [], 'enrolment');
    await batch(sibling, admin, '2026-03-15T08:00:00Z', []);
    await seedMembership(
      prisma,
      school,
      amina,
      await seedCohort(prisma, school),
    );

    const module = await Test.createTestingModule({
      controllers: [LearnerBatchListController],
      providers: [
        LearnerBatchListService,
        { provide: PrismaService, useValue: prisma },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({
        canActivate: (context: ExecutionContext) => {
          const req = context.switchToHttp().getRequest<AuthenticatedRequest>();
          req.user = sessions.get(String(req.headers['x-test-session']));
          return true;
        },
      })
      .compile();
    app = module.createNestApplication();
    app.useGlobalPipes(new BrightPathValidationPipe());
    await app.init();
  }, 600_000);

  afterAll(async () => {
    await app?.close();
    await db?.stop();
  });

  const list = (who: string, query: Record<string, string | number>) =>
    request(app.getHttpServer())
      .get(LIST)
      .query(query)
      .set('x-test-session', who);
  const ids = (body: { data: { batch_id: string }[] }) =>
    body.data.map((b) => b.batch_id);

  it('lists the school onboarding batches newest first, to any holder there', async () => {
    const answer = await list('second', { organization_id: school.schoolId });
    expect(answer.status).toBe(200);
    expect(ids(answer.body)).toEqual([newer, older]);
    expect(answer.body.data[1]).toEqual({
      batch_id: older,
      created_at: '2026-02-01T08:00:00.000Z',
      created_by_name: expect.any(String),
      state: 'completed_with_failures',
      counts: { total: 2, placed: 1, unplaced: 1 },
    });
    expect(answer.body.data[1].created_by_name).not.toBe('');
    expect(answer.body.pagination).toBe('LIVE_KEYSET');
    expect(JSON.stringify(answer.body)).not.toMatch(/Secret|LN-/);
  });

  it('pages by a cursor bound to the person, the tenant and the school', async () => {
    const first = await list('admin', {
      organization_id: school.schoolId,
      limit: 1,
    });
    expect(ids(first.body)).toEqual([newer]);
    const cursor = String(first.body.meta.nextCursor);
    const next = await list('admin', {
      organization_id: school.schoolId,
      limit: 1,
      cursor,
    });
    expect(ids(next.body)).toEqual([older]);
    expect(next.body.meta).toEqual({
      limit: 1,
      hasMore: false,
      nextCursor: null,
    });
    const borrowed = await list('second', {
      organization_id: school.schoolId,
      limit: 1,
      cursor,
    });
    expect(borrowed.status).toBe(400);
    expect(
      (await list('admin', { organization_id: school.schoolId, limit: 101 }))
        .status,
    ).toBe(400);
    expect(
      (await list('admin', { organization_id: school.schoolId, page: 2 }))
        .status,
    ).toBe(400);
  });

  it('treats a cursor from another of the caller schools like one naming no page', async () => {
    const first = await list('both', {
      organization_id: school.schoolId,
      limit: 1,
    });
    const cursor = String(first.body.meta.nextCursor);
    const carried = await list('both', {
      organization_id: sibling.schoolId,
      limit: 1,
      cursor,
    });
    const garbage = await list('both', {
      organization_id: sibling.schoolId,
      limit: 1,
      cursor: 'nothing',
    });
    expect([carried.status, carried.body.code, carried.body.message]).toEqual([
      garbage.status,
      garbage.body.code,
      garbage.body.message,
    ]);
    expect(carried.status).toBe(400);
  });

  it('gives a sibling school, another tenant and an ended grant nothing', async () => {
    const query = { organization_id: school.schoolId };
    const unknown = await list('admin', { organization_id: randomUUID() });
    const elsewhere = await list('sibling', query);
    const otherTenant = await list('foreign', query);
    expect([unknown.status, elsewhere.status, otherTenant.status]).toEqual([
      404, 404, 404,
    ]);
    expect(elsewhere.body.message).toBe(unknown.body.message);
    expect(otherTenant.body.message).toBe(unknown.body.message);
    expect((await list('ended', query)).status).toBe(403);
    expect((await list('nobody', query)).status).toBe(403);
  });
});
