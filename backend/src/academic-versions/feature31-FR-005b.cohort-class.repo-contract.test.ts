/**
 * Feature 31 FR-005.b and feature 96 FR-016.a on the whole migration chain:
 * publishing a cohort version derives one class and one section through the real
 * service, and no label route or stored legacy enrolment writer may change them.
 */
import { randomUUID } from 'node:crypto';
import { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import {
  seedSchool,
  seedStudent,
  seedTenant,
  seedUser,
  startChainDb,
  type SeededSchool,
} from '../enrolment-read/enrolment-read-db.spec-helper';
import {
  removeScopedClass,
  updateScopedClass,
} from '../classes/class-scoped-write.helper';
import { softDeleteClassCascade } from '../classes/class-soft-delete.helper';
import { assertSectionHasCapacity } from '../enrollments/enrollment-capacity-guard';
import { assertSectionsHaveCapacity } from '../enrollments/enrollment-bulk-capacity-guard';
import { readLearnerBatchOptions } from '../enrollments/learner-batch/learner-batch-options-helper';
import { validateLearnerBatchItems } from '../enrollments/learner-batch/learner-batch-validate.helper';
import { commitLearnerBatchItem } from '../enrollments/learner-batch/learner-batch-item-commit.helper';
import { LEARNER_BATCH_ITEM_CODES } from '../enrollments/learner-batch/learner-batch.constants';
import { filterException } from '../common/filters/error-envelope.fixture';
import { AcademicCohortVersionService } from './academic-cohort-version.service';
import * as versionReads from './academic-cohort-version.helper';

// The batch option list reads live grants; this file proves the store rows.
jest.mock('../enrollments/learner-batch/learner-batch-scope.helper', () => ({
  assertLearnerBatchAuthority: jest.fn(),
}));

const day = (iso: string) => new Date(`${iso}T00:00:00Z`);

describe('BP-ACADEMIC-COHORT-001 FR-005.b the cohort is the class', () => {
  let db: Awaited<ReturnType<typeof startChainDb>>;
  let prisma: PrismaService;
  let school: SeededSchool;
  let tenantId: string;
  const actor = randomUUID();

  beforeAll(async () => {
    db = await startChainDb();
    prisma = db.prisma;
    tenantId = await seedTenant(prisma);
    school = await seedSchool(prisma, tenantId);
    await prisma.schools.updateMany({
      where: { tenant_id: tenantId, organization_id: school.schoolId },
      data: { level: 'primary' },
    });
    await prisma.$executeRaw(
      Prisma.sql`INSERT INTO auth.users (id) VALUES (${actor}::uuid)`,
    );
    const profile = {
      tenant_id: tenantId,
      organization_id: school.schoolId,
    };
    await prisma.profiles.upsert({
      where: { id: actor },
      create: { id: actor, ...profile },
      update: profile,
    });
  }, 600_000);

  afterAll(async () => {
    await db.stop();
  });

  const scope = () => ({
    tenantWide: false,
    organizationIds: [school.schoolId],
  });
  const service = () => new AcademicCohortVersionService(prisma);
  const levelCode = () => school.schoolId.slice(0, 18);
  const input = (name: string, calendar = school.calendarId) => ({
    intent_id: randomUUID(),
    calendar_version_id: calendar,
    name,
    level_code: levelCode(),
    capacity: 35,
  });
  const publish = (name: string, dto = input(name)) =>
    service().publish(actor, tenantId, scope(), dto);
  const classesOf = (cohortKey: string) =>
    prisma.classes.findMany({
      where: { tenant_id: tenantId, source_cohort_key: cohortKey },
      orderBy: { created_at: 'asc' },
    });
  const sectionsOf = (cohortKey: string) =>
    prisma.class_sections.findMany({
      where: { tenant_id: tenantId, source_cohort_key: cohortKey },
      orderBy: { created_at: 'asc' },
    });
  const cohortCount = () =>
    prisma.academic_cohort_versions.count({ where: { tenant_id: tenantId } });

  async function nextYearCalendar(): Promise<string> {
    const scoped = { tenant_id: tenantId, organization_id: school.schoolId };
    const year = await prisma.academic_years.create({
      data: {
        tenant_id: tenantId,
        name: `2027 ${randomUUID().slice(0, 8)}`,
        start_date: day('2027-01-01'),
        end_date: day('2027-12-31'),
        status: 'active',
      },
    });
    const calendar = await prisma.academic_calendar_versions.create({
      data: {
        ...scoped,
        academic_year_id: year.id,
        version_no: 1,
        status: 'draft',
        created_by: randomUUID(),
      },
    });
    await prisma.academic_calendar_terms.create({
      data: {
        ...scoped,
        version_id: calendar.id,
        term_no: 1,
        label: 'Term 1',
        starts_on: day('2027-01-05'),
        ends_on: day('2027-04-03'),
      },
    });
    await prisma.$executeRaw(Prisma.sql`
      SELECT public.academic_calendar_publish(
        ${tenantId}::uuid, ${school.schoolId}::uuid, ${calendar.id}::uuid, ${randomUUID()}::uuid)`);
    return calendar.id;
  }

  it('publishing derives one class and one section from the version, once', async () => {
    const dto = input('Grade 5 Blue');
    const cohort = await publish('Grade 5 Blue', dto);
    expect(cohort.class_derivation).toBe('DERIVED');
    await publish('Grade 5 Blue', dto);
    const classes = await classesOf(cohort.cohort_key);
    expect(classes).toHaveLength(1);
    expect(classes[0]).toMatchObject({
      organization_id: school.schoolId,
      academic_year_id: school.yearId,
      grade_level_id: school.gradeLevelId,
      name: 'Grade 5 Blue',
      capacity: 35,
      is_active: true,
      code: null,
      class_teacher_id: null,
      room_number: null,
    });
    expect(await sectionsOf(cohort.cohort_key)).toEqual([
      expect.objectContaining({
        class_id: classes[0].id,
        name: 'Grade 5 Blue',
        academic_year_id: school.yearId,
        grade_level_id: school.gradeLevelId,
        capacity: 35,
        is_active: true,
      }),
    ]);
    await expect(
      prisma.student_enrollments.count({ where: { tenant_id: tenantId } }),
    ).resolves.toBe(0);
  });

  it('a supersede in the same year updates the same rows in place', async () => {
    const cohort = await publish('Grade 5 Green');
    const [before] = await classesOf(cohort.cohort_key);
    const [sectionBefore] = await sectionsOf(cohort.cohort_key);
    await service().supersede(actor, tenantId, scope(), cohort.cohort_key, {
      ...input('Grade 5 Emerald'),
      capacity: 40,
      base_version_no: 1,
    });
    const classes = await classesOf(cohort.cohort_key);
    expect(classes).toEqual([
      expect.objectContaining({
        id: before.id,
        name: 'Grade 5 Emerald',
        capacity: 40,
        is_active: true,
      }),
    ]);
    expect(await sectionsOf(cohort.cohort_key)).toEqual([
      expect.objectContaining({
        id: sectionBefore.id,
        name: 'Grade 5 Emerald',
        capacity: 40,
      }),
    ]);
  });

  it('a supersede into another year adds that year and deactivates, never moves, the old rows', async () => {
    const cohort = await publish('Grade 5 Amber');
    const [before] = await classesOf(cohort.cohort_key);
    await service().supersede(actor, tenantId, scope(), cohort.cohort_key, {
      ...input('Grade 5 Amber', await nextYearCalendar()),
      base_version_no: 1,
    });
    const classes = await classesOf(cohort.cohort_key);
    expect(classes).toHaveLength(2);
    expect(classes[0]).toMatchObject({
      id: before.id,
      academic_year_id: school.yearId,
      is_active: false,
    });
    expect(classes[1].academic_year_id).not.toBe(school.yearId);
    expect(classes[1].is_active).toBe(true);
    const sections = await sectionsOf(cohort.cohort_key);
    expect(sections.map((s) => s.is_active)).toEqual([false, true]);
  });

  it('a name over 100 characters refuses the whole publication (422)', async () => {
    const before = await cohortCount();
    await expect(publish('N'.repeat(101))).rejects.toMatchObject({
      code: 'ACADEMIC.COHORT.CLASS_NAME_TOO_LONG',
      status: 422,
    });
    await expect(cohortCount()).resolves.toBe(before);
    await expect(publish('N'.repeat(100))).resolves.toMatchObject({
      version_no: 1,
    });
  });

  it('a name a typed class holds refuses the publication (409) and adopts nothing', async () => {
    const typed = await prisma.classes.findFirstOrThrow({
      where: { id: school.classId, tenant_id: tenantId },
    });
    const before = await cohortCount();
    await expect(publish(typed.name)).rejects.toMatchObject({
      code: 'ACADEMIC.COHORT.CLASS_NAME_TAKEN',
      status: 409,
      details: expect.objectContaining({ name: typed.name }),
    });
    await expect(cohortCount()).resolves.toBe(before);
    await expect(
      prisma.classes.findFirstOrThrow({
        where: { id: typed.id, tenant_id: tenantId },
      }),
    ).resolves.toMatchObject({ source_cohort_key: null });
  });

  it('a second cohort with the same name in the year is refused (409), and the answer names both', async () => {
    const calendar = await nextYearCalendar();
    await publish('Grade 5 Twin', input('Grade 5 Twin', calendar));
    const before = await cohortCount();
    const refusal: unknown = await publish(
      'Grade 5 Twin',
      input('Grade 5 Twin', calendar),
    ).then(
      () => null,
      (error: unknown) => error,
    );
    const answer = filterException(refusal, '/api/v1/academic/cohorts');
    expect(answer.status).toBe(409);
    expect(answer.raw).toContain('ACADEMIC.COHORT.CLASS_NAME_TAKEN');
    const year = (refusal as { details: { academic_year: string } }).details
      .academic_year;
    expect(year).toMatch(/^2027 /);
    expect(answer.raw).toContain(`"name":"Grade 5 Twin"`);
    expect(answer.raw).toContain(`"academic_year":"${year}"`);
    await expect(cohortCount()).resolves.toBe(before);
  });

  it('label routes set only the teacher and room of a derived class', async () => {
    const cohort = await publish('Grade 5 Labels');
    const [derived] = await classesOf(cohort.cohort_key);
    const refused = { code: 'ACADEMIC.CLASS.DERIVED_READ_ONLY', status: 409 };
    for (const change of [
      { name: 'Other' },
      { capacity: 10 },
      { is_active: false },
      { grade_level_id: randomUUID() },
      { academic_year_id: randomUUID() },
    ]) {
      await expect(
        updateScopedClass(prisma, derived.id, tenantId, change, scope()),
      ).rejects.toMatchObject(refused);
    }
    await expect(
      removeScopedClass(prisma, derived.id, tenantId, scope()),
    ).rejects.toMatchObject(refused);
    await expect(
      softDeleteClassCascade(prisma, derived.id, tenantId),
    ).rejects.toMatchObject(refused);
    // The portal edit form sends the whole class back: unchanged values pass.
    await expect(
      updateScopedClass(
        prisma,
        derived.id,
        tenantId,
        {
          name: derived.name,
          capacity: derived.capacity,
          academic_year_id: derived.academic_year_id,
          grade_level_id: derived.grade_level_id,
          room_number: 'B2',
          class_teacher_id: undefined,
        },
        scope(),
      ),
    ).resolves.toMatchObject({ room_number: 'B2', name: 'Grade 5 Labels' });
    await expect(sectionsOf(cohort.cohort_key)).resolves.toEqual([
      expect.objectContaining({ is_active: true }),
    ]);
  });

  it('BP-ENROLMENT-CREATE-001 FR-016.a no stored legacy enrolment reaches a derived section', async () => {
    const cohort = await publish('Grade 5 Sealed');
    const [section] = await sectionsOf(cohort.cohort_key);
    const refused = {
      code: 'ACADEMIC.CLASS_SECTION.DERIVED_NO_LEGACY_ENROLMENT',
      status: 409,
    };
    await expect(
      prisma.$transaction((tx) =>
        assertSectionHasCapacity(tx, tenantId, section.id),
      ),
    ).rejects.toMatchObject(refused);
    await expect(
      prisma.$transaction((tx) =>
        assertSectionsHaveCapacity(tx, tenantId, [section.id]),
      ),
    ).rejects.toMatchObject(refused);

    const options = await readLearnerBatchOptions(
      prisma,
      { tenantId, userId: actor },
      { organization_id: school.schoolId },
    );
    expect(options.class_sections.map((s) => s.id)).not.toContain(section.id);
    expect(options.class_sections.map((s) => s.id)).toContain(school.sectionId);

    await seedStudent(prisma, school);
    const item = {
      learner_number: `NEW-${randomUUID().slice(0, 8)}`,
      first_name: 'New',
      last_name: 'Learner',
      class_section_id: section.id,
      grade_level_id: school.gradeLevelId,
    };
    const findings = await validateLearnerBatchItems(
      prisma,
      {
        tenantId,
        organizationId: school.schoolId,
        academicYearId: school.yearId,
      },
      [item],
    );
    expect(findings[0].error_code).not.toBeNull();
    const scoped = { tenant_id: tenantId, organization_id: school.schoolId };
    const leaseOwner = randomUUID();
    const batch = await prisma.learner_batches.create({
      data: {
        ...scoped,
        academic_year_id: school.yearId,
        created_by: actor,
        intent_id: randomUUID(),
        idempotency_key: 'a'.repeat(64),
        request_fingerprint: 'b'.repeat(64),
        state: 'processing',
        total_items: 1,
        pending_count: 1,
        lease_owner: leaseOwner,
      },
    });
    await prisma.learner_batch_items.create({
      data: {
        ...scoped,
        ...item,
        batch_id: batch.id,
        item_index: 0,
        requested_status: 'enrolled',
      },
    });
    const actorId = await seedUser(prisma, tenantId);
    await prisma.$transaction((tx) =>
      commitLearnerBatchItem(
        tx,
        {
          tenantId,
          organizationId: school.schoolId,
          academicYearId: school.yearId,
          batchId: batch.id,
          leaseOwner,
          actorId,
          enrollmentDate: day('2026-01-06'),
        },
        0,
      ),
    );
    await expect(
      prisma.learner_batch_items.findFirstOrThrow({
        where: { tenant_id: tenantId, batch_id: batch.id },
      }),
    ).resolves.toMatchObject({
      error_code: LEARNER_BATCH_ITEM_CODES.TARGET_INVALID,
      enrollment_id: null,
    });
    await expect(
      prisma.student_enrollments.count({
        where: { tenant_id: tenantId, class_section_id: section.id },
      }),
    ).resolves.toBe(0);
  });

  it('a level with no active grade level derives no class, and the next publication after one exists derives it', async () => {
    const scoped = { tenant_id: tenantId, organization_id: school.schoolId };
    const level = { ...scoped, id: school.gradeLevelId };
    await prisma.grade_levels.updateMany({
      where: level,
      data: { is_active: false },
    });
    // The publication guard reads the level structure; this file proves derivation.
    const guard = jest
      .spyOn(versionReads, 'assertCohortInputs')
      .mockResolvedValue(undefined);
    try {
      const cohort = await publish('Grade 5 Later');
      expect(cohort.class_derivation).toBe('SKIPPED_NO_ACTIVE_GRADE_LEVEL');
      await expect(classesOf(cohort.cohort_key)).resolves.toEqual([]);
      await expect(sectionsOf(cohort.cohort_key)).resolves.toEqual([]);

      await prisma.grade_levels.updateMany({
        where: level,
        data: { is_active: true },
      });
      // Nothing is backfilled: the class arrives with the next version.
      await expect(classesOf(cohort.cohort_key)).resolves.toEqual([]);
      const next = await service().supersede(
        actor,
        tenantId,
        scope(),
        cohort.cohort_key,
        { ...input('Grade 5 Later'), base_version_no: 1 },
      );
      expect(next.class_derivation).toBe('DERIVED');
      await expect(classesOf(cohort.cohort_key)).resolves.toHaveLength(1);
      await expect(sectionsOf(cohort.cohort_key)).resolves.toHaveLength(1);
      const history = await service().history(
        actor,
        tenantId,
        scope(),
        cohort.cohort_key,
      );
      // Both versions share the year, and so the class keyed to it.
      expect(history.map((v) => v.class_derivation)).toEqual([
        'DERIVED',
        'DERIVED',
      ]);
    } finally {
      guard.mockRestore();
      await prisma.grade_levels.updateMany({
        where: level,
        data: { is_active: true },
      });
    }
  });

  it('BM-198 a supersede to a level with no active grade level is refused once a class exists, and nothing is written', async () => {
    const cohort = await publish('Probe Old');
    const [classBefore] = await classesOf(cohort.cohort_key);
    const [sectionBefore] = await sectionsOf(cohort.cohort_key);
    const versions = await cohortCount();
    const guard = jest
      .spyOn(versionReads, 'assertCohortInputs')
      .mockResolvedValue(undefined);
    try {
      await expect(
        service().supersede(actor, tenantId, scope(), cohort.cohort_key, {
          ...input('Probe New'),
          level_code: 'UNGRADED',
          capacity: 5,
          base_version_no: 1,
        }),
      ).rejects.toMatchObject({
        code: 'ACADEMIC.COHORT.GRADE_LEVEL_MISSING',
        status: 409,
        details: { level_code: 'UNGRADED' },
      });
    } finally {
      guard.mockRestore();
    }
    await expect(cohortCount()).resolves.toBe(versions);
    await expect(classesOf(cohort.cohort_key)).resolves.toEqual([classBefore]);
    await expect(sectionsOf(cohort.cohort_key)).resolves.toEqual([
      sectionBefore,
    ]);
  });

  it('BM-198 a supersede to another graded level updates that class and section in place', async () => {
    const scoped = { tenant_id: tenantId, organization_id: school.schoolId };
    const other = await prisma.grade_levels.create({
      data: {
        ...scoped,
        name: 'Grade Six',
        code: 'G6',
        level: 6,
        education_level: 'primary',
      },
    });
    const cohort = await publish('Grade 6 Move');
    const [before] = await classesOf(cohort.cohort_key);
    await service().supersede(actor, tenantId, scope(), cohort.cohort_key, {
      ...input('Grade 6 Move'),
      level_code: 'G6',
      capacity: 12,
      base_version_no: 1,
    });
    const moved = { grade_level_id: other.id, capacity: 12 };
    await expect(classesOf(cohort.cohort_key)).resolves.toEqual([
      expect.objectContaining({ id: before.id, ...moved }),
    ]);
    await expect(sectionsOf(cohort.cohort_key)).resolves.toEqual([
      expect.objectContaining(moved),
    ]);
  });
});
