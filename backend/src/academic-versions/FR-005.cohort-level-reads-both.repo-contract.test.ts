/**
 * Feature 31 FR-005 with feature 24 migration order step 4 ("dual-read",
 * features/feature-24-locale-policy.md:320): a cohort's level is a code of an
 * active legacy grade level of this school, or of this school's level structure
 * in force today. The real route, capability guard and SQL over the whole
 * migration chain; only session authentication is stood in.
 */
import { type ExecutionContext, type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { SupabaseGuard } from '../auth/supabase.guard';
import {
  admittedCurriculumVariant,
  signUpSchool,
  startWholeChain,
} from '../common/testing/whole-chain-school.spec-helper';
import { insertStructureVersion } from '../locale-policy/locale-policy-level-structure.helper';
import { PrismaService } from '../prisma/prisma.service';
import type { ReleaseAuthorityDb } from '../release-authority/testing/release-authority-pglite.fixtures';
import { BrightPathValidationPipe } from '../common/validation/brightpath-validation.pipe';
import { AcademicCohortVersionController } from './academic-cohort-version.controller';
import { AcademicCohortVersionService } from './academic-cohort-version.service';

jest.setTimeout(240_000);

const day = (value: string) => new Date(`${value}T00:00:00.000Z`);

let db: ReleaseAuthorityDb;
let prisma: PrismaService;
let app: INestApplication;
/** The session the next request authenticates as. */
let acting: { sub: string; tenant_id: string };
let tenantId: string;
let school: string;
let calendarVersionId: string;

async function structure(
  scope: { tenant: string; school: string; actor: string },
  variantId: string,
  versionNo: number,
  window: { from: string; to?: string },
  code: string,
) {
  const row = await insertStructureVersion(prisma, {
    tenantId: scope.tenant,
    organizationId: scope.school,
    institutionType: 'school',
    variantId,
    versionNo,
    effectiveFrom: window.from,
    priorVersionId: null,
    actorId: scope.actor,
    levels: [{ code, name: `Level ${code}`, ordinal: 1 }],
  });
  if (window.to)
    await prisma.academic_level_structures.update({
      where: { id: row.id },
      data: { status: 'superseded', effective_to: day(window.to) },
    });
}

beforeAll(async () => {
  db = await startWholeChain();
  prisma = db.prisma;

  const own = await signUpSchool(prisma);
  const foreign = await signUpSchool(prisma);
  tenantId = own.tenant;
  school = own.school;
  acting = { sub: own.person, tenant_id: own.tenant };
  // Academic versions need the school's institution level (feature 62).
  await prisma.schools.updateMany({
    where: { tenant_id: tenantId, organization_id: school },
    data: { level: 'secondary' },
  });
  // A school leaf and its one school profile are written together.
  const sibling = await prisma.$transaction(async (tx) => {
    const leaf = await tx.organizations.create({
      data: { tenant_id: tenantId, name: 'Sibling', type: 'school' },
    });
    await tx.schools.create({
      data: { tenant_id: tenantId, organization_id: leaf.id, name: 'Sibling' },
    });
    return leaf;
  });
  await prisma.access_grants.create({
    data: {
      tenant_id: tenantId,
      scope_kind: 'SCHOOL',
      organization_id: school,
      principal_id: own.person,
      operations: ['BP-ACADEMIC-COHORT-001'],
      effective_from: day('2020-01-01'),
      status: 'ACTIVE',
      granted_by: randomUUID(),
      intent_id: randomUUID(),
      request_digest: 'a'.repeat(64),
      grant_key: 'b'.repeat(64),
      role: 'school_administrator',
    },
  });
  const year = await prisma.academic_years.create({
    data: {
      tenant_id: tenantId,
      name: '2030',
      start_date: day('2030-01-01'),
      end_date: day('2030-12-31'),
      status: 'active',
    },
  });
  // The chain admits a calendar version only as a draft that is then published.
  const calendar = await prisma.academic_calendar_versions.create({
    data: {
      tenant_id: tenantId,
      organization_id: school,
      academic_year_id: year.id,
      version_no: 1,
      status: 'draft',
      created_by: own.person,
    },
  });
  calendarVersionId = calendar.id;
  await prisma.academic_calendar_versions.update({
    where: { id: calendar.id },
    data: {
      status: 'published',
      published_by: own.person,
      published_at: new Date(),
    },
  });
  await prisma.grade_levels.create({
    data: {
      tenant_id: tenantId,
      organization_id: school,
      name: 'Legacy level',
      code: 'LEGACY1',
      level: 1,
      education_level: 'secondary',
    },
  });
  const variant = await admittedCurriculumVariant(prisma);
  const mine = { tenant: tenantId, school, actor: own.person };
  // This school: an ended version, one still in force, one not yet begun.
  await structure(
    mine,
    variant.id,
    1,
    { from: '2020-01-01', to: '2021-01-01' },
    'ENDED1',
  );
  await structure(
    mine,
    variant.id,
    2,
    { from: '2021-01-01', to: '2099-01-01' },
    'NOW1',
  );
  await structure(mine, variant.id, 3, { from: '2099-01-01' }, 'LATER1');
  // Later than this school's own version: without the school predicate the
  // latest start would be this one, so a tie on the date cannot hide its loss.
  await structure(
    { ...mine, school: sibling.id },
    variant.id,
    1,
    { from: '2022-01-01' },
    'SIBLING1',
  );
  await structure(
    { tenant: foreign.tenant, school: foreign.school, actor: foreign.person },
    variant.id,
    1,
    { from: '2021-01-01' },
    'FOREIGN1',
  );

  const module = await Test.createTestingModule({
    controllers: [AcademicCohortVersionController],
    providers: [
      AcademicCohortVersionService,
      { provide: PrismaService, useValue: prisma },
    ],
  })
    .overrideGuard(SupabaseGuard)
    .useValue({
      canActivate: (context: ExecutionContext) => {
        context.switchToHttp().getRequest<{ user: object }>().user = {
          ...acting,
        };
        return true;
      },
    })
    .compile();
  app = module.createNestApplication();
  app.useGlobalPipes(new BrightPathValidationPipe());
  await app.init();
});

afterAll(async () => {
  await app?.close();
  await db?.stop();
});

function publish(levelCode: string) {
  return request(app.getHttpServer())
    .post('/academic/cohorts')
    .send({
      intent_id: randomUUID(),
      calendar_version_id: calendarVersionId,
      name: `Class ${levelCode} ${randomUUID().slice(0, 8)}`,
      level_code: levelCode,
      capacity: 30,
    });
}

describe('FR-005 a cohort level is read from the structure and the legacy table', () => {
  it.each(['NOW1', 'LEGACY1'])('admits %s', async (code) => {
    const answer = await publish(code);
    expect([answer.status, answer.body.level_code]).toEqual([201, code]);
  });

  // FR-005.b, ledger BM-198: a level of the structure alone has no grade level.
  it('BP-ACADEMIC-COHORT-001 FR-005.b a structure-only level publishes and says it derived no class', async () => {
    const answer = await publish('NOW1');
    expect([answer.status, answer.body.class_derivation]).toEqual([
      201,
      'SKIPPED_NO_ACTIVE_GRADE_LEVEL',
    ]);
    const key = answer.body.cohort_key as string;
    const rows = await prisma.classes.count({
      where: { tenant_id: tenantId, source_cohort_key: key },
    });
    expect(rows).toBe(0);
    const history = await request(app.getHttpServer()).get(
      `/academic/cohorts/${key}/versions`,
    );
    // A read cannot tell why no class exists, so it names no cause.
    expect(history.body).toMatchObject([{ class_derivation: 'NONE' }]);
    const list = await request(app.getHttpServer()).get(
      '/academic/cohorts?limit=100',
    );
    expect(
      (list.body.data as { cohort_key: string }[]).find(
        (row) => row.cohort_key === key,
      ),
    ).toMatchObject({ class_derivation: 'NONE' });
  });

  it.each([
    ['NOSUCH1', 'in neither source'],
    ['SIBLING1', "of another school's structure"],
    ['FOREIGN1', "of another tenant's structure"],
    ['ENDED1', 'of a superseded structure that has ended'],
    ['LATER1', 'of a structure not yet in force'],
  ])('refuses %s, a code %s', async (code) => {
    const answer = await publish(code);
    expect([answer.status, answer.body.code]).toEqual([
      422,
      'ACADEMIC_COHORT_LEVEL_INVALID',
    ]);
    const written = await prisma.academic_cohort_versions.count({
      where: { tenant_id: tenantId, organization_id: school, level_code: code },
    });
    expect(written).toBe(0);
  });
});
