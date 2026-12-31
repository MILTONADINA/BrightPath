/**
 * Feature 96 FR-013 over HTTP on the whole migration chain: the real module,
 * controllers, guards and services. Only the session guard is stood in for, and
 * every person holds access_grants rows only (no user_roles label).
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
import { approverOperation } from '../approver-grants/approver-families';
import { AuditModule } from '../audit/audit.module';
import { SupabaseGuard } from '../auth/supabase.guard';
import { undeclaredResponseKeys } from '../common/validation/response-projection';
import { HttpExceptionFilter } from '../common/filters/http-exception.filter';
import { EnrolmentCreateModule } from '../enrolment-create/enrolment-create.module';
import { PrismaModule } from '../prisma/prisma.module';
import { PrismaService } from '../prisma/prisma.service';
import {
  CohortSectionLinkPageDto,
  CohortSectionLinkViewDto,
  CohortSectionOptionPageDto,
} from './dto/cohort-section-link.dto';
import {
  seedCohort,
  seedSchool,
  seedTenant,
  seedUser,
  startChainDb,
  type SeededSchool,
} from './enrolment-read-db.spec-helper';

const DAY = 86_400_000;

describe('BP-ENROLMENT-CREATE-001 FR-013 the cohort-to-section link routes', () => {
  let db: Awaited<ReturnType<typeof startChainDb>>;
  let prisma: PrismaService;
  let app: INestApplication;
  let tenantId: string;
  let school: SeededSchool;
  let sibling: SeededSchool;
  let cohortId: string;
  let drafter: string;
  let approver: string;
  let stranger: string;
  let siblingAdmin: string;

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
    // A nomination is stored with its ISSUED event, as the naming path writes it.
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

  beforeAll(async () => {
    db = await startChainDb();
    prisma = db.prisma;
    tenantId = await seedTenant(prisma);
    school = await seedSchool(prisma, tenantId);
    sibling = await seedSchool(prisma, tenantId);
    cohortId = await seedCohort(prisma, school);
    [drafter, approver, stranger, siblingAdmin] = [
      await person(),
      await person(),
      await person(),
      await person(),
    ];
    await grant(drafter, school.schoolId, 'school_administrator', [
      'BP-ENROLMENT-CREATE-001',
    ]);
    await grant(siblingAdmin, sibling.schoolId, 'school_administrator', [
      'BP-ENROLMENT-CREATE-001',
    ]);
    await grant(stranger, school.schoolId, 'teacher', [
      'BP-ATTENDANCE-COMMIT-001',
    ]);
    // A staff member by grant, named by the school: no role label anywhere.
    await grant(approver, school.schoolId, 'teacher', [
      'BP-ATTENDANCE-COMMIT-001',
    ]);
    await grant(approver, school.schoolId, null, [
      approverOperation('cohort_section_link'),
    ]);

    const moduleRef = await Test.createTestingModule({
      imports: [PrismaModule, AuditModule, EnrolmentCreateModule],
    })
      .overrideProvider(PrismaService)
      .useValue(prisma)
      .overrideGuard(SupabaseGuard)
      .useValue({
        canActivate: (context: ExecutionContext) => {
          const req = context.switchToHttp().getRequest<{
            headers: Record<string, string | undefined>;
            user?: object;
          }>();
          req.user = {
            sub: req.headers['x-test-user'],
            tenant_id: tenantId,
            ...(req.headers['x-test-impersonated']
              ? { actorSub: randomUUID(), impersonationSessionId: 'imp-1' }
              : {}),
          };
          return true;
        },
      })
      .compile();
    app = moduleRef.createNestApplication({ logger: false });
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    app.useGlobalFilters(new HttpExceptionFilter());
    await app.init();
  }, 600_000);

  afterAll(async () => {
    await app?.close();
    await db.stop();
  });

  const base = (schoolId: string = school.schoolId) =>
    `/enrolment/schools/${schoolId}/cohort-section-links`;
  const as = (
    test: request.Test,
    user: string,
    impersonated = false,
  ): request.Test => {
    test.set('x-test-user', user);
    test.set('Idempotency-Key', randomUUID());
    if (impersonated) test.set('x-test-impersonated', '1');
    return test;
  };
  const draft = (
    user: string,
    body: Record<string, unknown> = {},
    schoolId?: string,
    impersonated = false,
  ) =>
    as(
      request(app.getHttpServer()).post(base(schoolId)),
      user,
      impersonated,
    ).send({
      intent_id: randomUUID(),
      cohort_version_id: cohortId,
      class_section_id: school.sectionId,
      ...body,
    });
  const publish = (user: string, linkId: string, impersonated = false) =>
    as(
      request(app.getHttpServer()).post(`${base()}/${linkId}/publication`),
      user,
      impersonated,
    ).send({ intent_id: randomUUID() });
  const list = (user: string, schoolId?: string, impersonated = false) =>
    as(request(app.getHttpServer()).get(base(schoolId)), user, impersonated);
  const linkCount = () =>
    prisma.cohort_section_link_versions.count({
      where: { tenant_id: tenantId },
    });

  it('a holder drafts once; a repeat returns the same open draft', async () => {
    const first = await draft(drafter).expect(201);
    expect(first.body).toMatchObject({
      organization_id: school.schoolId,
      cohort_version_id: cohortId,
      class_section_id: school.sectionId,
      version_no: 1,
      status: 'draft',
      drafted_by: drafter,
      published_by: null,
    });
    const again = await draft(drafter).expect(201);
    expect(again.body.id).toBe(first.body.id);
    await expect(linkCount()).resolves.toBe(1);
  });

  it('drafting is refused without the capability, at a sibling school and when impersonated', async () => {
    const before = await linkCount();
    await draft(stranger).expect(403);
    await draft(approver).expect(403);
    // A school the caller holds no grant in is not disclosed.
    await draft(siblingAdmin).expect(404);
    await draft(drafter, {}, sibling.schoolId).expect(404);
    await draft(drafter, {}, undefined, true).expect(403);
    // Another school's section is never linkable.
    await draft(drafter, { class_section_id: sibling.sectionId }).expect(409);
    await draft(drafter, { extra: 'field' }).expect(400);
    // FR-016: a write without its intent is refused.
    await draft(drafter, { intent_id: undefined }).expect(400);
    await expect(linkCount()).resolves.toBe(before);
  });

  it('only the named person publishes, never the drafter and never impersonated', async () => {
    const link = (await draft(drafter).expect(201)).body as { id: string };
    const unnamed = await publish(drafter, link.id).expect(403);
    expect(JSON.stringify(unnamed.body)).toContain(
      'ENROLMENT_SECTION_LINK_APPROVER_NOT_NAMED',
    );
    await publish(stranger, link.id).expect(403);
    await publish(siblingAdmin, link.id).expect(403);
    await publish(approver, link.id, true).expect(403);
    await grant(drafter, school.schoolId, null, [
      approverOperation('cohort_section_link'),
    ]);
    const own = await publish(drafter, link.id).expect(409);
    expect(JSON.stringify(own.body)).toContain(
      'ENROLMENT_SECTION_LINK_SECOND_PERSON_REQUIRED',
    );

    const published = await publish(approver, link.id).expect(201);
    expect(published.body).toMatchObject({
      id: link.id,
      status: 'published',
      published_by: approver,
    });
    const repeated = await publish(approver, link.id).expect(409);
    expect(JSON.stringify(repeated.body)).toContain(
      'ENROLMENT_SECTION_LINK_NOT_DRAFT',
    );
  });

  it('the list shows the school to a holder or the approver only, paged', async () => {
    await draft(drafter).expect(201);
    const all = await list(drafter).expect(200);
    expect(all.body.data.length).toBeGreaterThanOrEqual(2);
    expect(all.body.meta).toMatchObject({ limit: 50, hasMore: false });
    await list(approver).expect(200);
    await list(stranger).expect(403);
    await list(siblingAdmin).expect(403);
    await list(drafter, undefined, true).expect(403);
    const page = await list(drafter).query({ limit: 1 }).expect(200);
    expect(page.body.data).toHaveLength(1);
    expect(page.body.meta).toMatchObject({
      hasMore: true,
      nextCursor: page.body.data[0].id,
    });
    const rest = await list(drafter)
      .query({ limit: 1, cursor: page.body.meta.nextCursor })
      .expect(200);
    expect(rest.body.data[0].id).not.toBe(page.body.data[0].id);
    const other = await list(siblingAdmin, sibling.schoolId).expect(200);
    expect(other.body.data).toEqual([]);
  });

  const options = (
    user: string,
    query: Record<string, string | number> = {},
    schoolId?: string,
    impersonated = false,
  ) =>
    as(
      request(app.getHttpServer()).get(`${base(schoolId)}/section-options`),
      user,
      impersonated,
    ).query({ cohort_version_id: cohortId, ...query });

  it('FR-013.a the list names the cohort and the section of each link', async () => {
    const all = await list(drafter).expect(200);
    expect(all.body.pagination).toBe('LIVE_KEYSET');
    expect(all.body.data[0]).toMatchObject({
      cohort_name: 'Cohort',
      class_section_name: 'East',
    });
  });

  it('FR-013.a the drafter picks from the sections of the school and the cohort year, paged', async () => {
    const klass = await prisma.classes.create({
      data: {
        tenant_id: tenantId,
        organization_id: school.schoolId,
        academic_year_id: school.yearId,
        grade_level_id: school.gradeLevelId,
        name: 'Second class',
      },
    });
    const second = await prisma.class_sections.create({
      data: { tenant_id: tenantId, class_id: klass.id, name: 'North' },
    });
    const retired = await prisma.class_sections.create({
      data: {
        tenant_id: tenantId,
        class_id: klass.id,
        name: 'Closed',
        is_active: false,
      },
    });
    const all = await options(drafter).expect(200);
    expect(all.body).toMatchObject({
      pagination: 'LIVE_KEYSET',
      meta: { limit: 50, hasMore: false, nextCursor: null },
    });
    const ids = (all.body.data as { id: string }[]).map((row) => row.id);
    expect(ids.sort()).toEqual([school.sectionId, second.id].sort());
    expect(ids).not.toContain(retired.id);
    expect(ids).not.toContain(sibling.sectionId);
    expect(all.body.data).toContainEqual({
      id: second.id,
      name: 'North',
      class_name: 'Second class',
    });
    const page = await options(drafter, { limit: 1 }).expect(200);
    expect(page.body.meta).toMatchObject({
      hasMore: true,
      nextCursor: page.body.data[0].id,
    });
    const rest = await options(drafter, {
      limit: 1,
      cursor: page.body.meta.nextCursor,
    }).expect(200);
    expect(rest.body.data[0].id).not.toBe(page.body.data[0].id);
    await options(drafter, { limit: 101 }).expect(400);
  });

  /** A second academic year at the school, with its own cohort and section. */
  async function laterYear() {
    const scope = { tenant_id: tenantId, organization_id: school.schoolId };
    const year = await prisma.academic_years.create({
      data: {
        tenant_id: tenantId,
        name: `2027 ${randomUUID()}`,
        start_date: new Date('2027-01-01T00:00:00Z'),
        end_date: new Date('2027-12-31T00:00:00Z'),
        status: 'draft',
      },
      select: { id: true },
    });
    const calendar = await prisma.academic_calendar_versions.create({
      data: {
        ...scope,
        academic_year_id: year.id,
        version_no: 1,
        status: 'draft',
        created_by: randomUUID(),
      },
      select: { id: true },
    });
    await prisma.academic_calendar_terms.create({
      data: {
        ...scope,
        version_id: calendar.id,
        term_no: 1,
        label: 'Term 1',
        starts_on: new Date('2027-01-05T00:00:00Z'),
        ends_on: new Date('2027-04-03T00:00:00Z'),
      },
    });
    // A published cohort needs a published calendar.
    await prisma.$executeRaw(Prisma.sql`
      SELECT public.academic_calendar_publish(
        ${tenantId}::uuid, ${school.schoolId}::uuid, ${calendar.id}::uuid,
        ${randomUUID()}::uuid)`);
    const cohort = await seedCohort(prisma, {
      ...school,
      calendarId: calendar.id,
    });
    const klass = await prisma.classes.create({
      data: {
        ...scope,
        academic_year_id: year.id,
        grade_level_id: school.gradeLevelId,
        name: 'Later class',
      },
      select: { id: true },
    });
    const section = await prisma.class_sections.create({
      data: { tenant_id: tenantId, class_id: klass.id, name: 'Later' },
      select: { id: true },
    });
    return { cohortId: cohort, sectionId: section.id };
  }

  const altered = (id: string) =>
    `${id.slice(0, -1)}${id.endsWith('0') ? '1' : '0'}`;
  const refusedCursor = async (call: request.Test) => {
    const response = await call;
    expect(response.status).toBe(400);
    expect(JSON.stringify(response.body)).toContain(
      'Invalid pagination cursor',
    );
  };
  /** Every id met by following nextCursor one row at a time. */
  async function walk(
    page: (query: Record<string, string | number>) => request.Test,
  ): Promise<string[]> {
    const met: string[] = [];
    let cursor: string | null = null;
    do {
      const response = await page(
        cursor ? { limit: 1, cursor } : { limit: 1 },
      ).expect(200);
      met.push(...(response.body.data as { id: string }[]).map((r) => r.id));
      cursor = response.body.meta.nextCursor as string | null;
    } while (cursor && met.length < 100);
    return met;
  }
  const idsOf = (body: { data: { id: string }[] }) =>
    body.data.map((row) => row.id);

  it('API-PAGE-AC-002 a link cursor belongs to its school and walks the list once', async () => {
    await draft(drafter).expect(201);
    const all = idsOf((await list(drafter).expect(200)).body);
    expect(all.length).toBeGreaterThan(1);
    await refusedCursor(
      list(siblingAdmin, sibling.schoolId).query({ cursor: all[0] }),
    );
    await refusedCursor(list(drafter).query({ cursor: altered(all[0]) }));
    await expect(walk((q) => list(drafter).query(q))).resolves.toEqual(all);
  });

  it('API-PAGE-AC-002 a section cursor belongs to its school and cohort year and walks the list once', async () => {
    const later = await laterYear();
    const siblingCohort = await seedCohort(prisma, sibling);
    const all = idsOf((await options(drafter).expect(200)).body);
    expect(all.length).toBeGreaterThan(1);
    expect(
      idsOf(
        (
          await options(drafter, { cohort_version_id: later.cohortId }).expect(
            200,
          )
        ).body,
      ),
    ).toEqual([later.sectionId]);
    // Issued at this school, offered at the sibling school.
    await refusedCursor(
      options(
        siblingAdmin,
        { cohort_version_id: siblingCohort, cursor: all[0] },
        sibling.schoolId,
      ),
    );
    // Issued for one cohort version, offered with another.
    await refusedCursor(
      options(drafter, {
        cohort_version_id: later.cohortId,
        cursor: all[0],
      }),
    );
    await refusedCursor(options(drafter, { cursor: altered(all[0]) }));
    await expect(walk((q) => options(drafter, q))).resolves.toEqual(all);
  });

  it('FR-013.a the section list needs the enrolment capability at the school of the cohort', async () => {
    await options(stranger).expect(403);
    await options(approver).expect(403);
    await options(siblingAdmin).expect(404);
    await options(drafter, {}, undefined, true).expect(403);
    // Another school's cohort is not found at this school.
    await options(siblingAdmin, {}, sibling.schoolId).expect(404);
  });

  it('BP-BLUEPRINT-0387-001 FR-006 each link route answers only keys its response DTO declares', async () => {
    const drafted = await draft(drafter).expect(201);
    const published = await publish(
      approver,
      (drafted.body as { id: string }).id,
    ).expect(201);
    const listed = await list(drafter).expect(200);
    const offered = await options(drafter).expect(200);
    for (const [dto, body] of [
      [CohortSectionLinkViewDto, drafted.body],
      [CohortSectionLinkViewDto, published.body],
      [CohortSectionLinkPageDto, listed.body],
      [CohortSectionOptionPageDto, offered.body],
    ] as const) {
      expect(undeclaredResponseKeys(dto, body)).toEqual([]);
    }
  });

  it('FR-013 a class of another academic year cannot be linked to the cohort', async () => {
    const later = await laterYear();
    const before = await linkCount();
    const refused = await draft(drafter, {
      class_section_id: later.sectionId,
    }).expect(409);
    expect(refused.body).toMatchObject({
      error: { code: 'ENROLMENT_SECTION_LINK_TARGET_INVALID' },
    });
    await expect(linkCount()).resolves.toBe(before);
  });

  it('FR-013.c only the named person ends a published link, once, and nothing else changes', async () => {
    const end = (
      user: string,
      linkId: string,
      { schoolId, impersonated = false, body = {} } = {} as {
        schoolId?: string;
        impersonated?: boolean;
        body?: Record<string, unknown>;
      },
    ) =>
      as(
        request(app.getHttpServer()).post(`${base(schoolId)}/${linkId}/end`),
        user,
        impersonated,
      ).send({ intent_id: randomUUID(), reason: 'Wrong section', ...body });
    const row = (id: string) =>
      prisma.cohort_section_link_versions.findFirstOrThrow({
        where: { tenant_id: tenantId, id },
      });
    const link = (await draft(drafter).expect(201)).body as { id: string };

    const early = await end(approver, link.id).expect(409);
    expect(JSON.stringify(early.body)).toContain(
      'ENROLMENT_SECTION_LINK_NOT_PUBLISHED',
    );
    await publish(approver, link.id).expect(201);
    const published = await row(link.id);

    await end(stranger, link.id).expect(403);
    await end(siblingAdmin, link.id).expect(403);
    await end(approver, link.id, { impersonated: true }).expect(403);
    await end(approver, link.id, { schoolId: sibling.schoolId }).expect(403);
    await end(approver, link.id, { body: { intent_id: undefined } }).expect(
      400,
    );
    await end(approver, link.id, { body: { reason: '  ' } }).expect(400);
    await end(approver, link.id, { body: { reason: undefined } }).expect(400);
    await end(approver, randomUUID()).expect(404);
    await expect(row(link.id)).resolves.toEqual(published);

    const ended = await end(approver, link.id).expect(201);
    expect(ended.body).toMatchObject({ id: link.id, status: 'superseded' });
    const recorded = await row(link.id);
    expect(recorded).toEqual({
      ...published,
      status: 'superseded',
      ended_by: approver,
      ended_at: expect.any(Date),
      end_reason: 'Wrong section',
    });
    await end(approver, link.id).expect(409);
    // The record is written once: the database refuses a rewrite.
    await expect(
      prisma.cohort_section_link_versions.update({
        where: { tenant_id: tenantId, id: link.id },
        data: { end_reason: 'Rewritten' },
      }),
    ).rejects.toThrow('enrolment.section_link_immutable');
    await prisma.profiles.update({
      where: { id: approver, tenant_id: tenantId },
      data: { full_name: 'Head Teacher' },
    });
    const listed = await list(approver).expect(200);
    expect(
      (listed.body.data as { id: string }[]).find((l) => l.id === link.id),
    ).toMatchObject({
      ended_by: approver,
      ended_by_name: 'Head Teacher',
      end_reason: 'Wrong section',
    });
  });
});
