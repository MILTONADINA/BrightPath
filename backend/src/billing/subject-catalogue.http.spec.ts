import { ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { approverOperation } from '../approver-grants/approver-families';
import { SupabaseGuard } from '../auth/supabase.guard';
import { BRIGHTPATH_VALIDATION_PIPE_OPTIONS } from '../common/validation/brightpath-validation.pipe';
import {
  buildProgressionPolicyWorld,
  sessionGuard,
} from '../learner-membership/testing/progression-policy-world';
import { PrismaService } from '../prisma/prisma.service';
import { BillingModule } from './billing.module';
import { catalogueDb } from './subject-catalogue.spec-helper';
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
  const other = p.person(p.otherTenant, p.otherTenantSchool);
  const nomination = {
    operations: [approverOperation('academic.subject_catalogue')],
  };
  p.grantRow(writer, ids.school, { operations: ['academic.subject.write'] });
  p.grantRow(reader, ids.school, { operations: ['academic.subject.read'] });
  p.grantRow(publisher, ids.school, nomination);
  p.grantRow(other, p.otherTenantSchool, nomination);
  const people = new Map([
    ['writer', writer],
    ['publisher', publisher],
    ['reader', reader],
    ['none', p.person()],
    ['other', other],
    ['support', { ...writer, impersonatedBy: publisher.id }],
  ]);
  const db = await catalogueDb({
    subjects: [
      { id: 's1', tenant_id: ids.tenant, code: 'MATH', is_active: true },
    ],
  });
  const { subjects, subject_catalogue_drafts, subject_catalogue_versions } =
    db.tables;
  Object.assign(prisma, {
    subjects,
    subject_catalogue_drafts,
    subject_catalogue_versions,
    access_grants: listed(prisma.rows('access_grants')),
  });
  const moduleRef = await Test.createTestingModule({ imports: [BillingModule] })
    .overrideProvider(PrismaService)
    .useValue(prisma)
    .overrideGuard(SupabaseGuard)
    .useValue(sessionGuard(people))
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
    };
    const draft = (caller: string, school = ids.school) =>
      http
        .post(path)
        .set('x-test-person', caller)
        .set('Idempotency-Key', 'idem-0001')
        .send({ ...body, organization_id: school });
    const list = (caller: string) =>
      http.get(path).set('x-test-person', caller).query(scope);
    for (const caller of ['none', 'support', 'other']) {
      await draft(caller).expect(403);
      await list(caller).expect(403);
    }
    await draft('reader').expect(403);
    await draft('writer', ids.sibling).expect(403);
    expect(db.data.subject_catalogue_drafts).toHaveLength(0);
    const result = await draft('writer').expect(201);
    const { id } = result.body as { id: string };
    await draft('writer').expect(201);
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
    for (const caller of ['writer', 'support', 'none', 'reader'])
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
  } finally {
    await app.close();
  }
});
