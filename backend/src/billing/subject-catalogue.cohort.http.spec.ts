import { ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { approverOperation } from '../approver-grants/approver-families';
import { SupabaseGuard } from '../auth/supabase.guard';
import { BRIGHTPATH_VALIDATION_PIPE_OPTIONS } from '../common/validation/brightpath-validation.pipe';
import { buildProgressionPolicyWorld } from '../learner-membership/testing/progression-policy-world';
import { PrismaService } from '../prisma/prisma.service';
import { listed } from '../ux-journeys/grant-rows.spec-helper';
import { loadAllCoreSubjectCodes } from './billing-subject-catalog.helper';
import { BillingModule } from './billing.module';
import { IdempotencyInterceptor } from '../common/interceptors/idempotency.interceptor';
import { keyStore } from './options-world.spec-helper';
import { elevationReads } from './subject-catalogue-session.spec-helper';
import {
  catalogueDb,
  grade,
  GRADE,
  OTHER_GRADE,
  PROGRAMME,
} from './subject-catalogue.spec-helper';

jest.mock('../audit/integrity/audit-fact-writer.helper', () => ({
  ...jest.requireActual<
    typeof import('../audit/integrity/audit-fact-writer.helper')
  >('../audit/integrity/audit-fact-writer.helper'),
  appendAuditFact: jest.fn(),
}));

const path = '/subject-catalogue/drafts';

async function harness({ interceptor = false } = {}) {
  const p = buildProgressionPolicyWorld({ grantOnly: true });
  const { prisma, ids } = p.world;
  const writer = p.person();
  const second = p.person();
  const publisher = p.person();
  const writing = { operations: ['academic.subject.write'] };
  const nomination = {
    operations: [approverOperation('academic.subject_catalogue')],
  };
  const writerGrant = p.grantRow(writer, ids.school, writing);
  p.grantRow(second, ids.school, writing);
  p.grantRow(second, ids.school, nomination);
  p.grantRow(publisher, ids.school, nomination);
  const people = new Map([
    ['writer', writer],
    ['second', second],
    ['publisher', publisher],
  ]);
  const db = await catalogueDb({
    tenants: [{ id: ids.tenant, timezone: 'Africa/Nairobi' }],
    grade_levels: [
      grade(GRADE, ids.school, 'Form 1', ids.tenant),
      grade(OTHER_GRADE, ids.school, 'Form 2', ids.tenant),
    ],
    programs: [
      {
        id: PROGRAMME,
        tenant_id: ids.tenant,
        organization_id: ids.school,
        program_name: 'Sciences',
        is_active: true,
      },
    ],
    subjects: [
      {
        tenant_id: ids.tenant,
        code: 'MATH',
        name: 'Mathematics',
        is_active: true,
        source_organization_id: null,
      },
    ],
  });
  const session = elevationReads(prisma, people);
  const t = db.tables;
  Object.assign(prisma, {
    grade_levels: t.grade_levels,
    programs: t.programs,
    tenants: t.tenants,
    subjects: t.subjects,
    subject_catalogue_drafts: t.subject_catalogue_drafts,
    subject_catalogue_draft_intents: t.subject_catalogue_draft_intents,
    subject_catalogue_versions: t.subject_catalogue_versions,
    access_grants: listed(prisma.rows('access_grants')),
  });
  /** Runs each time the write takes a lock: a change made while waiting. */
  const waiting = { run: () => undefined as unknown };
  const locks = prisma as unknown as { $executeRaw: () => Promise<number> };
  locks.$executeRaw = () => {
    waiting.run();
    return Promise.resolve(1);
  };
  Object.assign(prisma, { idempotency_keys: keyStore() });
  const moduleRef = await Test.createTestingModule({ imports: [BillingModule] })
    .overrideProvider(PrismaService)
    .useValue(prisma)
    .overrideGuard(SupabaseGuard)
    .useValue(session.guard)
    .compile();
  const app = moduleRef.createNestApplication();
  app.useGlobalPipes(new ValidationPipe(BRIGHTPATH_VALIDATION_PIPE_OPTIONS));
  if (interceptor)
    app.useGlobalInterceptors(
      new IdempotencyInterceptor(prisma as unknown as PrismaService),
    );
  await app.init();
  const http = request(app.getHttpServer() as Parameters<typeof request>[0]);
  const body = (over: object = {}) => ({
    organization_id: ids.school,
    subject_code: 'MATH',
    is_core: true,
    base_version: 0,
    reason: 'School curriculum',
    grade_level_id: GRADE,
    effective_from: '2026-01-05',
    ...over,
  });
  const draft = (caller: string, key: string, over: object = {}) =>
    http
      .post(path)
      .set('x-test-person', caller)
      .set('Idempotency-Key', key)
      .send(body(over));
  const publish = (caller: string, id: string, key: string) =>
    http
      .post(`${path}/${id}/publish`)
      .set('x-test-person', caller)
      .set('Idempotency-Key', key)
      .send({ organization_id: ids.school });
  const made = async (caller: string, key: string, over: object = {}) =>
    ((await draft(caller, key, over).expect(201)).body as { id: string }).id;
  const revoke = (grantId: unknown) =>
    prisma.seed('access_grant_revocations', {
      tenant_id: ids.tenant,
      organization_id: ids.school,
      grant_id: grantId,
    });
  const core = async (cohort: object, now?: Date) =>
    (
      await loadAllCoreSubjectCodes(
        db.prisma,
        ids.tenant,
        ids.school,
        cohort,
        now,
      )
    ).map((row) => row.subject_code);
  return {
    app,
    http,
    ids,
    session,
    waiting,
    draft,
    publish,
    made,
    revoke,
    core,
    writer,
    writerGrant,
    versions: db.data.subject_catalogue_versions,
    drafts: db.data.subject_catalogue_drafts,
  };
}

describe('J115 core or optional per cohort, over the real routes', () => {
  let h: Awaited<ReturnType<typeof harness>>;
  beforeEach(async () => {
    h = await harness();
  });
  afterEach(() => h.app.close());

  it('STRUCT-SUBJ-007: refuses no cohort, two cohorts, a foreign cohort and no date', async () => {
    for (const over of [
      { grade_level_id: undefined },
      { program_id: PROGRAMME },
    ]) {
      const res = await h.draft('writer', 'k1', over).expect(422);
      expect(JSON.stringify(res.body)).toContain('COHORT_REQUIRED');
    }
    await h
      .draft('writer', 'k1', { grade_level_id: h.ids.sibling })
      .expect(422);
    await h.draft('writer', 'k1', { effective_from: undefined }).expect(400);
    await h.draft('writer', 'k1', { effective_from: '2026-02-30' }).expect(400);
    expect(h.drafts).toHaveLength(0);
  });

  it('STRUCT-SUBJ-008: programme over grade over nothing, and not before the date', async () => {
    const first = await h.made('writer', 'k1');
    await h.publish('publisher', first, 'p1').expect(201);
    const programme = await h.made('writer', 'k2', {
      grade_level_id: undefined,
      program_id: PROGRAMME,
      is_core: false,
    });
    await h.publish('publisher', programme, 'p2').expect(201);
    await expect(h.core({ gradeLevelId: GRADE })).resolves.toEqual(['MATH']);
    await expect(h.core({ gradeLevelId: OTHER_GRADE })).resolves.toEqual([]);
    await expect(
      h.core({ gradeLevelId: GRADE, programId: PROGRAMME }),
    ).resolves.toEqual([]);

    const later = await h.made('writer', 'k3', {
      is_core: false,
      base_version: 1,
      effective_from: '2026-03-01',
    });
    await h.publish('publisher', later, 'p3').expect(201);
    const at = (day: string) => new Date(`${day}T12:00:00.000Z`);
    await expect(
      h.core({ gradeLevelId: GRADE }, at('2026-02-28')),
    ).resolves.toEqual(['MATH']);
    await expect(
      h.core({ gradeLevelId: GRADE }, at('2026-03-01')),
    ).resolves.toEqual([]);
    const early = await h
      .draft('writer', 'k4', { base_version: 2, effective_from: '2026-02-01' })
      .expect(409);
    expect(JSON.stringify(early.body)).toContain('EFFECTIVE_DATE_BEFORE');
  });

  it('STRUCT-SUBJ-007: whoever drafted any draft of the series cannot publish it', async () => {
    await h.made('second', 'k1');
    const id = await h.made('writer', 'k2', { is_core: false });
    await h.publish('second', id, 'p1').expect(403);
    expect(h.versions).toHaveLength(0);
    await h.publish('publisher', id, 'p2').expect(201);
  });

  it('refuses the same intent from another person, for each write', async () => {
    const id = await h.made('writer', 'k1');
    await h.draft('second', 'k1').expect(409);
    await h.publish('publisher', id, 'p1').expect(201);
    await h.publish('second', id, 'p1').expect(409);
    expect(h.drafts).toHaveLength(1);
    expect(h.versions).toHaveLength(1);
  });

  it('STRUCT-SUBJ-010: a grant ended while the draft waits writes nothing and frees the key', async () => {
    h.waiting.run = () => h.revoke(h.writerGrant.id);
    await h.draft('writer', 'k1').expect(403);
    expect(h.drafts).toHaveLength(0);
  });

  it('STRUCT-SUBJ-010: a second factor that runs out during the wait writes nothing', async () => {
    h.waiting.run = () => h.session.proven.clear();
    await h.draft('writer', 'k1').expect(403);
    expect(h.drafts).toHaveLength(0);
    h.waiting.run = () => undefined;
    const id = await h.made('writer', 'k1');
    h.waiting.run = () => h.session.proven.clear();
    await h.publish('publisher', id, 'p1').expect(403);
    expect(h.versions).toHaveLength(0);
    h.waiting.run = () => undefined;
    await h.publish('publisher', id, 'p1').expect(201);
  });

  it('a repeated draft passes the same live read: an ended grant gets no stored answer', async () => {
    await h.made('writer', 'k1');
    await h.made('writer', 'k1');
    h.revoke(h.writerGrant.id);
    await h.draft('writer', 'k1').expect(403);
  });

  it('STRUCT-SUBJ-011: pages grade levels and programmes for the picker', async () => {
    const ask = async (query: object) =>
      (
        await h.http
          .get(path)
          .set('x-test-person', 'publisher')
          .query({ organization_id: h.ids.school, ...query })
          .expect(200)
      ).body as { choices: { name: string }[]; choicesNextCursor: null };
    const grades = await ask({ choices: 'grade_level' });
    expect(grades.choices.map((c) => c.name)).toEqual(['Form 1', 'Form 2']);
    expect(grades.choicesNextCursor).toBeNull();
    const after = await ask({ choices: 'grade_level', choices_after: GRADE });
    expect(after.choices.map((c) => c.name)).toEqual(['Form 2']);
    expect((await ask({ choices: 'program' })).choices).toEqual([
      { id: PROGRAMME, name: 'Sciences' },
    ]);
  });
});

it('AC3: the idempotency layer answers a repeat only on the same live read', async () => {
  const h = await harness({ interceptor: true });
  try {
    const first = await h.draft('writer', 'key-0001').expect(201);
    const again = await h.draft('writer', 'key-0001').expect(201);
    expect(again.body).toEqual(first.body);
    const { body } = first as { body: { id?: string; data?: { id: string } } };
    const id = (body.data?.id ?? body.id) as string;
    const published = await h.publish('publisher', id, 'key-0002').expect(201);
    const repeat = await h.publish('publisher', id, 'key-0002').expect(201);
    expect(repeat.body).toEqual(published.body);
    expect(h.drafts).toHaveLength(1);
    expect(h.versions).toHaveLength(1);
    h.revoke(h.writerGrant.id);
    await h.draft('writer', 'key-0001').expect(403);
  } finally {
    await h.app.close();
  }
});
