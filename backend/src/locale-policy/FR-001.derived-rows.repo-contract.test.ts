/**
 * Feature 24 (BM-085, PROVISIONAL): a published level structure writes the
 * school's `grade_levels` rows and a published subject version writes its
 * `subjects` row, in the publishing transaction, on the replayed chain. Level
 * publishing also runs through its real route and guards with a grant-only
 * administrator; subject versions cannot be published through a route yet
 * (register cells pending), so they are driven through the service.
 */
import { type ExecutionContext } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { BrightPathValidationPipe } from '../common/validation/brightpath-validation.pipe';
import { deleteGradeLevelSafely } from '../academic/academic-delete-guard';
import { updateGradeLevelWithFeeGuard } from '../academic/grade-level-reparent.helper';
import { deleteSubjectSafely } from '../academic/subject-delete-guard.helper';
import { SubjectsAdminController } from '../academic/subjects-admin.controller';
import { ClassesGradeLevelsService } from '../classes/classes-grade-levels.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import {
  admittedCurriculumVariant,
  classifySchool,
  grantSchoolAdministrator,
  siblingSchool,
  signUpSchool,
  startWholeChain,
  tenantPerson,
} from '../common/testing/whole-chain-school.spec-helper';
import { PrismaService } from '../prisma/prisma.service';
import type { ReleaseAuthorityDb } from '../release-authority/testing/release-authority-pglite.fixtures';
import { LocalePolicyCapabilityGuard } from './locale-policy-capability.guard';
import { LocalePolicyCapabilityService } from './locale-policy-capability.service';
import { LocalePolicyLevelStructureController } from './locale-policy-level-structure.controller';
import { LocalePolicyLevelStructureService } from './locale-policy-level-structure.service';
import { LocalePolicySubjectService } from './locale-policy-subject.service';

jest.setTimeout(240_000);

const STRUCTURE_RECORD = 'academic_level_structure';

let db: ReleaseAuthorityDb;
let prisma: PrismaService;
let tenantId: string;
let school: string;
let sibling: string;
let person: string;
let variantId: string;
let levels: LocalePolicyLevelStructureService;
let subjects: LocalePolicySubjectService;

beforeAll(async () => {
  db = await startWholeChain();
  prisma = db.prisma;
  const own = await signUpSchool(prisma);
  ({ tenant: tenantId, school, person } = own);
  sibling = await siblingSchool(prisma, tenantId);
  await classifySchool(prisma, tenantId, school);
  await classifySchool(prisma, tenantId, sibling);
  variantId = (await admittedCurriculumVariant(prisma)).id;
  levels = new LocalePolicyLevelStructureService(prisma);
  subjects = new LocalePolicySubjectService(prisma);
});
afterAll(async () => {
  await db?.stop();
});

const actor = (organizationId: string) => ({
  tenantId,
  actorId: person,
  scope: { tenantWide: false, organizationIds: [organizationId] },
});

const levelList = (...codes: string[]) =>
  codes.map((code, index) => ({
    code,
    name: `Level ${code}`,
    ordinal: index + 1,
  }));

const gradeLevels = () =>
  prisma.grade_levels.findMany({
    where: { tenant_id: tenantId, organization_id: school },
    orderBy: { code: 'asc' },
    select: {
      code: true,
      name: true,
      level: true,
      education_level: true,
      source_record: true,
      is_active: true,
    },
  });

const subjectRows = (code: string) =>
  prisma.subjects.findMany({
    where: { tenant_id: tenantId, code },
    select: {
      id: true,
      name: true,
      is_active: true,
      source_organization_id: true,
      source_subject_key: true,
    },
  });

const publishSubject = (
  organizationId: string,
  code: string,
  intent = randomUUID(),
  effective_from = '2020-01-01',
) =>
  subjects.create(actor(organizationId), {
    intent_id: intent,
    organization_id: organizationId,
    code,
    name: `Subject ${code} ${organizationId.slice(0, 4)}`,
    curriculum_version: '1',
    schema_variant_id: variantId,
    effective_from,
  });

const derived = {
  source_record: STRUCTURE_RECORD,
  education_level: null,
  is_active: true,
};

describe('a published level structure writes the grade levels', () => {
  let structureId = '';

  it('writes one grade level per level, states no education level, and leaves a typed code alone', async () => {
    await prisma.grade_levels.create({
      data: {
        tenant_id: tenantId,
        organization_id: school,
        code: 'P2',
        name: 'Typed two',
        level: 9,
        education_level: 'primary',
      },
    });
    const intent = randomUUID();
    const body = {
      intent_id: intent,
      organization_id: school,
      schema_variant_id: variantId,
      effective_from: '2020-01-01',
      levels: levelList('P1', 'P2'),
    };
    structureId = (await levels.create(actor(school), body)).id;
    const rows = await gradeLevels();
    expect(rows).toEqual([
      { code: 'P1', name: 'Level P1', level: 1, ...derived },
      {
        code: 'P2',
        name: 'Typed two',
        level: 9,
        education_level: 'primary',
        source_record: null,
        is_active: true,
      },
    ]);
    // The same intent replays without a second effect.
    await levels.create(actor(school), body);
    expect(await gradeLevels()).toEqual(rows);
  });

  it('a later version updates by code and deactivates what it drops', async () => {
    await levels.supersede(actor(school), structureId, school, {
      intent_id: randomUUID(),
      base_version_no: 1,
      schema_variant_id: variantId,
      effective_from: '2021-01-01',
      levels: levelList('G1', 'P2'),
    });
    expect(
      (await gradeLevels()).map((r) => [r.code, r.is_active, r.source_record]),
    ).toEqual([
      ['G1', true, STRUCTURE_RECORD],
      ['P1', false, STRUCTURE_RECORD],
      ['P2', true, null],
    ]);
  });

  it('refuses a version that starts after today, writing nothing', async () => {
    const before = await gradeLevels();
    await expect(
      levels.supersede(
        actor(school),
        (await prisma.academic_level_structures.findFirst({
          where: {
            tenant_id: tenantId,
            organization_id: school,
            status: 'current',
          },
        }))!.id,
        school,
        {
          intent_id: randomUUID(),
          base_version_no: 2,
          schema_variant_id: variantId,
          effective_from: '2099-01-01',
          levels: levelList('LATER'),
        },
      ),
    ).rejects.toMatchObject({
      response: { code: 'LOCALE.FUTURE_EFFECTIVE_DATE_UNSUPPORTED' },
    });
    expect(await gradeLevels()).toEqual(before);
  });

  it('the label writers refuse to edit, move, archive or delete a derived level', async () => {
    const row = (await prisma.grade_levels.findFirst({
      where: { tenant_id: tenantId, organization_id: school, code: 'G1' },
    }))!;
    const scope = { tenantWide: true as const, organizationIds: [] };
    const classes = new ClassesGradeLevelsService(prisma);
    for (const write of [
      () =>
        updateGradeLevelWithFeeGuard(prisma, {
          id: row.id,
          tenantId,
          actorUserId: person,
          requestedOrganization: undefined,
          data: { name: 'Edited' },
          scope,
        }),
      () =>
        updateGradeLevelWithFeeGuard(prisma, {
          id: row.id,
          tenantId,
          actorUserId: person,
          requestedOrganization: sibling,
          data: { organization_id: sibling },
          scope,
        }),
      () =>
        classes.updateGradeLevel(row.id, tenantId, { name: 'Edited' }, person),
      () => classes.removeGradeLevel(row.id, tenantId, person),
      () => deleteGradeLevelSafely(prisma, row.id, tenantId),
    ])
      await expect(write()).rejects.toMatchObject({
        response: { code: 'ACADEMIC.ROW_DERIVED' },
      });
    expect(
      (await prisma.grade_levels.findFirst({ where: { id: row.id } }))!,
    ).toMatchObject({
      name: 'Level G1',
      organization_id: school,
      is_active: true,
    });
  });
});

describe('through the real route, with a grant-only administrator', () => {
  it('publishing a level structure writes that school’s grade levels', async () => {
    const third = await siblingSchool(prisma, tenantId);
    await classifySchool(prisma, tenantId, third);
    const administrator = await tenantPerson(prisma, tenantId, third);
    await grantSchoolAdministrator(prisma, {
      tenantId,
      schoolId: third,
      personId: administrator,
      capability: 'BP-ACADEMIC-LEVEL-001',
    });
    const module = await Test.createTestingModule({
      controllers: [LocalePolicyLevelStructureController],
      providers: [
        LocalePolicyCapabilityGuard,
        LocalePolicyCapabilityService,
        LocalePolicyLevelStructureService,
        { provide: PrismaService, useValue: prisma },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({
        canActivate: (context: ExecutionContext) => {
          context.switchToHttp().getRequest<{ user: object }>().user = {
            sub: administrator,
            tenant_id: tenantId,
          };
          return true;
        },
      })
      .compile();
    const app = module.createNestApplication();
    app.useGlobalPipes(new BrightPathValidationPipe());
    await app.init();
    try {
      const answer = await request(app.getHttpServer())
        .post('/academic/level-structures')
        .send({
          intent_id: randomUUID(),
          organization_id: third,
          schema_variant_id: variantId,
          effective_from: '2020-01-01',
          levels: levelList('R1'),
        });
      expect(answer.status).toBe(201);
    } finally {
      await app.close();
    }
    expect(
      await prisma.grade_levels.findMany({
        where: { tenant_id: tenantId, organization_id: third },
        select: { code: true, source_record: true },
      }),
    ).toEqual([{ code: 'R1', source_record: STRUCTURE_RECORD }]);
  });
});

describe('a published subject writes the subject row', () => {
  it('writes, renames and deactivates one row for the subject identity', async () => {
    const intent = randomUUID();
    const first = await publishSubject(school, 'MAT', intent);
    const [row] = await subjectRows('MAT');
    expect([row.name, row.source_organization_id, row.is_active]).toEqual([
      first.name,
      school,
      true,
    ]);
    await publishSubject(school, 'MAT', intent);
    expect(await subjectRows('MAT')).toEqual([row]);

    const next = await subjects.supersede(actor(school), first.id, school, {
      intent_id: randomUUID(),
      base_version_no: 1,
      name: 'Mathematics',
      curriculum_version: '2',
      schema_variant_id: variantId,
      effective_from: '2021-01-01',
    });
    expect((await subjectRows('MAT'))[0]).toEqual({
      ...row,
      name: 'Mathematics',
    });

    await subjects.archive(actor(school), next.id, school, {
      intent_id: randomUUID(),
      base_version_no: 2,
      effective_to: '2022-01-01',
    });
    expect((await subjectRows('MAT'))[0]).toMatchObject({
      id: row.id,
      is_active: false,
    });
  });

  it.each([
    ['a typed subject', 'ENG'],
    ["another school's derived subject", 'SCI'],
  ])('refuses a code held by %s, naming it', async (holder, code) => {
    if (holder === 'a typed subject')
      await prisma.subjects.create({
        data: { tenant_id: tenantId, code: 'eng', name: 'Typed English' },
      });
    else await publishSubject(sibling, code);
    const before = await subjectRows(code);
    await expect(publishSubject(school, code)).rejects.toMatchObject({
      response: {
        code: 'LOCALE.SUBJECT_CODE_TAKEN',
        message: expect.stringContaining(code),
      },
    });
    expect(await subjectRows(code)).toEqual(before);
    expect(
      await prisma.academic_subject_versions.count({
        where: { tenant_id: tenantId, organization_id: school, code },
      }),
    ).toBe(0);
  });

  it('refuses a version that starts after today, writing nothing', async () => {
    await expect(
      publishSubject(school, 'HIS', randomUUID(), '2099-01-01'),
    ).rejects.toMatchObject({
      response: { code: 'LOCALE.FUTURE_EFFECTIVE_DATE_UNSUPPORTED' },
    });
    expect(await subjectRows('HIS')).toEqual([]);
  });

  // PROVISIONAL (BM-143): nothing about a derived row takes effect in the future.
  it('refuses an archive that ends after today, leaving the subject active', async () => {
    const art = await publishSubject(school, 'MUS');
    await expect(
      subjects.archive(actor(school), art.id, school, {
        intent_id: randomUUID(),
        base_version_no: 1,
        effective_to: '2099-01-01',
      }),
    ).rejects.toMatchObject({
      response: { code: 'LOCALE.FUTURE_EFFECTIVE_DATE_UNSUPPORTED' },
    });
    expect((await subjectRows('MUS')).map((row) => row.is_active)).toEqual([
      true,
    ]);
  });

  // PROVISIONAL (BM-143): the inactive row keeps its code, so the refusal says why.
  it('says an archived subject held the code when it is published again', async () => {
    const art = await publishSubject(school, 'ART');
    await subjects.archive(actor(school), art.id, school, {
      intent_id: randomUUID(),
      base_version_no: 1,
      effective_to: '2021-06-01',
    });
    await expect(publishSubject(school, 'ART')).rejects.toMatchObject({
      response: {
        code: 'LOCALE.SUBJECT_CODE_TAKEN',
        message:
          'The subject code ART belonged to an archived subject and cannot be used again in your organisation.',
      },
    });
    expect((await subjectRows('ART')).map((row) => row.is_active)).toEqual([
      false,
    ]);
  });

  it('the label writers refuse to edit or delete a derived subject', async () => {
    await publishSubject(school, 'GEO');
    const [row] = await subjectRows('GEO');
    const controller = new SubjectsAdminController(prisma);
    for (const write of [
      () =>
        controller.update(
          row.id,
          {
            user: { sub: person, tenant_id: tenantId },
            organizationScope: { tenantWide: true, organizationIds: [] },
          } as never,
          { name: 'Edited' },
        ),
      () => deleteSubjectSafely(prisma, row.id, tenantId),
    ])
      await expect(write()).rejects.toMatchObject({
        response: { code: 'ACADEMIC.ROW_DERIVED' },
      });
    expect((await subjectRows('GEO'))[0].name).toBe(row.name);
  });
});
