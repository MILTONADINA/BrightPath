import { ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { approverOperation } from '../approver-grants/approver-families';
import { SupabaseGuard } from '../auth/supabase.guard';
import { BRIGHTPATH_VALIDATION_PIPE_OPTIONS } from '../common/validation/brightpath-validation.pipe';
import {
  buildProgressionPolicyWorld,
} from '../learner-membership/testing/progression-policy-world';
import { PrismaService } from '../prisma/prisma.service';
import { BillingModule } from './billing.module';
import { loadAllCoreSubjectCodes } from './billing-subject-catalog.helper';
import { catalogueDb, grade, GRADE } from './subject-catalogue.spec-helper';
import { elevationReads } from './subject-catalogue-session.spec-helper';
import { listed } from '../ux-journeys/grant-rows.spec-helper';

jest.mock('../audit/integrity/audit-fact-writer.helper', () => ({
  ...jest.requireActual<
    typeof import('../audit/integrity/audit-fact-writer.helper')
  >('../audit/integrity/audit-fact-writer.helper'),
  appendAuditFact: jest.fn(),
}));

const path = '/subject-catalogue/drafts';

it('STRUCT-SUBJ-005: grants alone draft, list and publish; refuse support, self, missing and foreign authority', async () => {
  const p = buildProgressionPolicyWorld({ grantOnly: true });
  const { prisma, ids } = p.world;
  const writer = p.person();
  const reader = p.person();
  const publisher = p.person();
  const colleague = p.person();
  const other = p.person(p.otherTenant, p.otherTenantSchool);
  const nomination = {
    operations: [approverOperation('academic.subject_catalogue')],
  };
  p.grantRow(writer, ids.school, { operations: ['academic.subject.write'] });
  p.grantRow(colleague, ids.school, { operations: ['academic.subject.write'] });
  p.grantRow(reader, ids.school, { operations: ['academic.subject.read'] });
  p.grantRow(publisher, ids.school, nomination);
  p.grantRow(other, p.otherTenantSchool, nomination);
  const people = new Map([
    ['writer', writer],
    ['again', { ...writer, session: 'session-2' }],
    ['missing', { ...writer, proofUntil: null }],
    ['expired', { ...writer, proofUntil: Date.now() - 1 }],
    ['expiredPublisher', { ...publisher, proofUntil: 1 }],
    ['missingPublisher', { ...publisher, proofUntil: null }],
    ['publisher', publisher],
    ['reader', reader],
    ['colleague', colleague],
    ['none', p.person()],
    ['label', p.labelOnly()],
    ['other', other],
    ['support', { ...writer, impersonatedBy: publisher.id }],
  ]);
  const db = await catalogueDb({
    tenants: [{ id: ids.tenant, timezone: 'Africa/Nairobi' }],
    grade_levels: [grade(GRADE, ids.school, 'Form 1', ids.tenant)],
    subjects: [
      {
        id: 's1',
        tenant_id: ids.tenant,
        code: 'MATH',
        is_active: true,
        source_organization_id: null,
      },
      {
        tenant_id: ids.tenant,
        code: 'ENG',
        is_active: true,
        source_organization_id: ids.school,
      },
      {
        tenant_id: ids.tenant,
        code: 'ART',
        is_active: true,
        source_organization_id: ids.sibling,
      },
    ],
  });
  const {
    subjects,
    subject_catalogue_drafts,
    subject_catalogue_draft_intents,
    subject_catalogue_versions,
  } = db.tables;
  const session = elevationReads(prisma, people);
  Object.assign(prisma, {
    grade_levels: db.tables.grade_levels,
    programs: db.tables.programs,
    tenants: db.tables.tenants,
    subjects,
    subject_catalogue_drafts,
    subject_catalogue_draft_intents,
    subject_catalogue_versions,
    access_grants: listed(prisma.rows('access_grants')),
  });
  const moduleRef = await Test.createTestingModule({ imports: [BillingModule] })
    .overrideProvider(PrismaService)
    .useValue(prisma)
    .overrideGuard(SupabaseGuard)
    .useValue(session.guard)
    .compile();
  const app = moduleRef.createNestApplication();
  app.useGlobalPipes(new ValidationPipe(BRIGHTPATH_VALIDATION_PIPE_OPTIONS));
  await app.init();
  try {
    const http = request(app.getHttpServer() as Parameters<typeof request>[0]);
    const scope = { organization_id: ids.school };
    const body = {
      ...scope,
      subject_code: 'MATH',
      is_core: true,
      base_version: 0,
      reason: 'School curriculum',
      grade_level_id: GRADE,
      effective_from: '2026-01-05',
    };
    const draft = (caller: string, school = ids.school) =>
      http
        .post(path)
        .set('x-test-person', caller)
        .set('Idempotency-Key', 'idem-0001')
        .send({ ...body, organization_id: school });
    const list = (caller: string) =>
      http.get(path).set('x-test-person', caller).query(scope);
    for (const caller of ['none', 'label', 'support', 'other']) {
      await draft(caller).expect(403);
      await list(caller).expect(403);
    }
    await draft('reader').expect(403);
    await draft('writer', ids.sibling).expect(403);
    expect(db.data.subject_catalogue_drafts).toHaveLength(0);
    for (const caller of ['missing', 'expired'])
      await draft(caller).expect(403);
    expect(
      (await list('reader')).body.subjects.map((s: { code: string }) => s.code),
    ).toEqual(['ENG', 'MATH']);
    const send = (subject_code: string) =>
      http
        .post(path)
        .set('x-test-person', 'writer')
        .set('Idempotency-Key', 'idem-0003')
        .send({ ...body, subject_code });
    await send('ART').expect(422);
    const extra = Array.from({ length: 99 }, (_, index) => ({
      ...db.data.subjects[0],
      code: `C${index}`,
    }));
    db.data.subjects.push(...extra);
    await send('MATH').expect(422);
    db.data.subjects.splice(3);
    const result = await draft('writer').expect(201);
    const { id } = result.body as { id: string };
    await draft('writer').expect(201);
    expect((await send('MATH').expect(201)).body.id).toBe(id);
    expect(db.data.subject_catalogue_drafts).toHaveLength(1);
    for (const caller of ['writer', 'reader', 'publisher']) {
      const page = await list(caller).expect(200);
      expect(page.body).toMatchObject({
        data: [{ id, subject_code: 'MATH', published_version: null }],
      });
    }
    const publish = (caller: string) =>
      http
        .post(`${path}/${id}/publish`)
        .set('x-test-person', caller)
        .set('Idempotency-Key', 'idem-0002')
        .send(scope);
    p.grantRow(writer, ids.school, nomination);
    for (const caller of [
      'writer',
      'again',
      'support',
      'none',
      'reader',
      'missingPublisher',
      'expiredPublisher',
    ])
      await publish(caller).expect(403);
    await publish('other').expect(404);
    expect(db.data.subject_catalogue_versions).toHaveLength(0);
    const published = await publish('publisher').expect(201);
    expect(published.body).toMatchObject({
      subject_code: 'MATH',
      version: 1,
      is_core: true,
    });
    expect(db.data.subject_catalogue_versions).toHaveLength(1);
    await expect(
      loadAllCoreSubjectCodes(db.prisma, ids.tenant, ids.school, {
        gradeLevelId: GRADE,
      }),
    ).resolves.toEqual([{ subject_code: 'MATH' }]);
    // STRUCT-SUBJ-006: after a colleague's correction both of the writer's
    // earlier requests still answer their own draft, by any route spelling.
    const correction = await http
      .post(path)
      .set('x-test-person', 'colleague')
      .set('Idempotency-Key', 'idem-0004')
      .send({ ...body, is_core: false, base_version: 1 })
      .expect(201);
    expect(correction.body.id).not.toBe(id);
    for (const spelling of [path, `${path}/`, '/Subject-Catalogue/drafts'])
      for (const key of ['idem-0001', 'idem-0003']) {
        const again = await http
          .post(spelling)
          .set('x-test-person', 'writer')
          .set('Idempotency-Key', key)
          .send(body)
          .expect(201);
        expect(again.body.id).toBe(id);
      }
    expect(db.data.subject_catalogue_drafts).toHaveLength(2);
  } finally {
    await app.close();
  }
});
