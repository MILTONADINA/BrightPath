/**
 * Feature 31 FR-041/FR-042: the two enrolment reads over HTTP, through the real
 * controllers, the real school-capability guard and grant rows, on the whole
 * migration chain. Authentication is a fixture guard.
 */
import { randomUUID } from 'node:crypto';
import { type ExecutionContext, type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AuditService } from '../audit/audit.service';
import type { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { SupabaseGuard } from '../auth/supabase.guard';
import { BrightPathValidationPipe } from '../common/validation/brightpath-validation.pipe';
import { PrismaService } from '../prisma/prisma.service';
import {
  seedCohort,
  seedMembership,
  seedSchool,
  seedStudent,
  seedTenant,
  seedUser,
  startChainDb,
  type SeededSchool,
} from '../enrolment-read/enrolment-read-db.spec-helper';
import { EnrolmentMembershipListController } from './enrolment-membership-list.controller';
import { EnrolmentMembershipListService } from './enrolment-membership-list.service';
import { EnrolmentPolicyController } from './enrolment-policy.controller';
import { EnrolmentPolicyService } from './enrolment-policy.service';

type Session = NonNullable<AuthenticatedRequest['user']>;
const sessions = new Map<string, Session>();

describe('BP-ENROLMENT-CREATE-001 enrolment reads', () => {
  let db: Awaited<ReturnType<typeof startChainDb>>;
  let prisma: PrismaService;
  let app: INestApplication;
  let school: SeededSchool;
  let sibling: SeededSchool;
  let foreign: SeededSchool;

  async function grant(principalId: string, s: SeededSchool) {
    await prisma.access_grants.create({
      data: {
        tenant_id: s.tenantId,
        scope_kind: 'SCHOOL',
        organization_id: s.schoolId,
        principal_id: principalId,
        // The role decides; the column may not be empty.
        operations: ['BP-ENROLMENT-CREATE-001'],
        role: 'school_administrator',
        status: 'ACTIVE',
        effective_from: new Date(Date.now() - 86_400_000),
        granted_by: randomUUID(),
        intent_id: randomUUID(),
        request_digest: 'a'.repeat(64),
        grant_key: randomUUID().replace(/-/g, '').padEnd(64, '0'),
      },
    });
  }

  /** A signed-in person of `tenantId` with a live grant in each named school. */
  async function person(
    name: string,
    tenantId: string,
    ...schools: SeededSchool[]
  ) {
    // The publication's audit row names a user, so the person has an account.
    const sub = await seedUser(prisma, tenantId);
    for (const s of schools) await grant(sub, s);
    sessions.set(name, {
      sub,
      tenant_id: tenantId,
      email: `${name}@example.test`,
    });
  }

  beforeAll(async () => {
    db = await startChainDb();
    prisma = db.prisma;
    const tenant = await seedTenant(prisma);
    school = await seedSchool(prisma, tenant);
    sibling = await seedSchool(prisma, tenant);
    foreign = await seedSchool(prisma, await seedTenant(prisma));
    await person('admin', tenant, school);
    await person('nobody', tenant);
    await person('sibling', tenant, sibling);
    await person('both', tenant, school, sibling);
    await person('foreign', foreign.tenantId, foreign);
    const admin = sessions.get('admin') as Session;
    sessions.set('elsewhere', { ...admin, tenant_id: foreign.tenantId });
    sessions.set('impersonated', {
      ...admin,
      actorSub: randomUUID(),
      impersonationSessionId: randomUUID(),
    });

    const module = await Test.createTestingModule({
      controllers: [
        EnrolmentPolicyController,
        EnrolmentMembershipListController,
      ],
      providers: [
        EnrolmentPolicyService,
        EnrolmentMembershipListService,
        AuditService,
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
    // Setup may have failed half-way; the database child must still be stopped.
    await app?.close();
    await db?.stop();
  });

  const get = (who: string, path: string) =>
    request(app.getHttpServer()).get(path).set('x-test-session', who);
  const post = (who: string, path: string, body: object) =>
    request(app.getHttpServer())
      .post(path)
      .set('x-test-session', who)
      .send(body);
  const PUBLISHED = '/enrolment-prerequisite-policies/published';

  async function publish(who: string, s: SeededSchool, kinds: string[]) {
    const draft = await post(who, '/enrolment-prerequisite-policies', {
      organization_id: s.schoolId,
      prerequisite_kinds: kinds,
      intent_id: randomUUID(),
    });
    expect(draft.status).toBe(201);
    const published = await post(
      who,
      `/enrolment-prerequisite-policies/${draft.body.id}/publish`,
      {
        organization_id: s.schoolId,
        intent_id: randomUUID(),
      },
    );
    expect(published.body.status).toBe('published');
  }

  it('BP-ENROLMENT-CREATE-001 FR-041: no published policy is an empty result, then the published one is read and a later draft is not', async () => {
    const before = await get('admin', PUBLISHED);
    expect([before.status, before.body]).toEqual([200, { policy: null }]);

    await publish('admin', school, ['ACCEPTED_OFFER']);
    await publish('admin', school, ['EXISTING_LEARNER']);
    await post('admin', '/enrolment-prerequisite-policies', {
      organization_id: school.schoolId,
      prerequisite_kinds: ['DRAFT_ONLY'],
      intent_id: randomUUID(),
    });

    const after = await get('admin', PUBLISHED);
    expect(after.status).toBe(200);
    expect(after.body.policy).toMatchObject({
      organization_id: school.schoolId,
      status: 'published',
      version_no: 2,
      prerequisite_kinds: ['EXISTING_LEARNER'],
    });
  });

  it('BP-ENROLMENT-CREATE-001 FR-041: no grant, another tenant, a named foreign school and impersonation are refused; a sibling reads only its own', async () => {
    for (const who of ['nobody', 'elsewhere', 'impersonated']) {
      await expect(get(who, PUBLISHED).then((r) => r.status)).resolves.toBe(
        403,
      );
    }
    for (const who of ['sibling', 'foreign']) {
      // The guard does not confirm a school the caller holds no grant in.
      const named = await get(
        who,
        `${PUBLISHED}?organization_id=${school.schoolId}`,
      );
      expect([named.status, named.body.policy]).toEqual([404, undefined]);
      const own = await get(who, PUBLISHED);
      expect([own.status, own.body]).toEqual([200, { policy: null }]);
    }
    const both = await get('both', PUBLISHED);
    expect([both.status, both.body.code]).toEqual([
      409,
      'ENROLMENT_SCHOOL_NOT_SINGLE',
    ]);
  });

  const members = (cohortVersionId: string, more = '') =>
    `/enrolment-memberships?cohort_version_id=${cohortVersionId}${more}`;

  it('BP-ENROLMENT-CREATE-001 FR-042: a cohort lists its members across versions, with ends marked and a removed learner unnamed', async () => {
    const first = await seedCohort(prisma, school);
    const current = await prisma.academic_cohort_versions.findFirstOrThrow({
      where: { id: first },
    });
    const staying = await seedStudent(prisma, school);
    const stayingId = await seedMembership(prisma, school, staying, first);
    const removed = await seedStudent(prisma, school);
    const removedId = await seedMembership(prisma, school, removed, first);
    await prisma.students.update({
      where: { id: removed },
      data: { deleted_at: new Date() },
    });
    await prisma.academic_cohort_versions.update({
      where: { id: first },
      data: { status: 'superseded' },
    });
    const { id: _id, created_at: _created, ...copied } = current;
    const second = await prisma.academic_cohort_versions.create({
      data: { ...copied, version_no: 2 },
      select: { id: true },
    });
    const leaving = await seedStudent(prisma, school);
    const leavingId = await seedMembership(prisma, school, leaving, second.id);
    await prisma.enrolment_membership_ends.create({
      data: {
        tenant_id: school.tenantId,
        organization_id: school.schoolId,
        membership_id: leavingId,
        ended_on: new Date('2026-03-02T00:00:00Z'),
        effective_at: new Date('2026-03-02T09:00:00Z'),
        reason_code: 'VOLUNTARY',
        intent_id: randomUUID(),
        request_digest: 'b'.repeat(64),
        actor_id: randomUUID(),
      },
    });

    const listed = await get('admin', members(second.id));
    expect(listed.status).toBe(200);
    expect(listed.body.pagination).toBe('LIVE_KEYSET');
    expect(listed.body.meta).toEqual({
      limit: 50,
      hasMore: false,
      nextCursor: null,
    });
    const byId = new Map(
      (listed.body.data as { id: string }[]).map((row) => [row.id, row]),
    );
    expect([...byId.keys()].sort()).toEqual(
      [stayingId, removedId, leavingId].sort(),
    );
    expect(byId.get(stayingId)).toMatchObject({
      learner_id: staying,
      first_name: 'Learner',
      admission_number: expect.stringMatching(/^ADM-/),
      effective_from: '2026-01-05',
      ended_on: null,
    });
    expect(byId.get(removedId)).toMatchObject({
      first_name: null,
      last_name: null,
      admission_number: null,
    });
    expect(byId.get(leavingId)).toMatchObject({ ended_on: '2026-03-02' });

    const one = await get('admin', members(second.id, '&limit=2'));
    expect(one.body.data).toHaveLength(2);
    expect(one.body.meta.hasMore).toBe(true);
    const rest = await get(
      'admin',
      members(second.id, `&limit=2&cursor=${one.body.meta.nextCursor}`),
    );
    expect(rest.body.meta.hasMore).toBe(false);
    expect(
      [...one.body.data, ...rest.body.data].map(
        (row: { id: string }) => row.id,
      ),
    ).toEqual([stayingId, removedId, leavingId].sort());
    for (const bad of [
      '&limit=101',
      '&limit=0',
      '&cursor=nope',
      '&organization_id=x',
    ]) {
      await expect(
        get('admin', members(second.id, bad)).then((r) => r.status),
      ).resolves.toBeGreaterThanOrEqual(400);
    }
    await expect(
      get('admin', '/enrolment-memberships').then((r) => r.status),
    ).resolves.toBe(400);
  });

  it('BP-ENROLMENT-CREATE-001 FR-042: a sibling or foreign cohort is not found; no grant, another tenant and impersonation are refused', async () => {
    const mine = await seedCohort(prisma, school);
    await seedMembership(
      prisma,
      school,
      await seedStudent(prisma, school),
      mine,
    );
    for (const other of [sibling, foreign]) {
      const theirs = await seedCohort(prisma, other);
      await seedMembership(
        prisma,
        other,
        await seedStudent(prisma, other),
        theirs,
      );
      await expect(
        get('admin', members(theirs)).then((r) => r.status),
      ).resolves.toBe(404);
    }
    for (const who of ['sibling', 'foreign']) {
      await expect(get(who, members(mine)).then((r) => r.status)).resolves.toBe(
        404,
      );
    }
    for (const who of ['nobody', 'elsewhere', 'impersonated']) {
      await expect(get(who, members(mine)).then((r) => r.status)).resolves.toBe(
        403,
      );
    }
    const held = await get('both', members(mine));
    expect(held.body.data).toHaveLength(1);
  });
});
