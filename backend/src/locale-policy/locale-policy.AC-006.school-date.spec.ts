import { Test } from '@nestjs/testing';
import { PrismaService } from '../prisma/prisma.service';
import {
  actorInSchool,
  mockPrisma,
  SCHOOL,
  structureRow,
  subjectRow,
  SUBJECT,
  TENANT,
  VARIANT,
  withSchoolAndVariant,
} from './locale-policy-fixtures.spec-helper';
import { LocalePolicyLevelStructureService } from './locale-policy-level-structure.service';
import { LocalePolicySubjectService } from './locale-policy-subject.service';

/**
 * BP-GLOBAL-AC-006: a date the user enters is a school-local calendar date, and
 * "the version in force today" is decided in the SCHOOL's timezone, never the
 * server's. Two service-boundary midnight cases per row (BP-ACADEMIC-LEVEL-001
 * and BP-ACADEMIC-SUBJECT-001): a UTC+3 school at 22:30 UTC is already on the
 * next school day, and a UTC-5 school at 03:00 UTC is still on the previous one.
 * The services run through Nest's testing module with PrismaService as a value,
 * so the production query and its tenant and school predicates are what is read.
 */

// 22:30 UTC on 2027-01-01 is 01:30 on 2027-01-02 in Africa/Nairobi (UTC+3).
const NAIROBI_LATE = new Date('2027-01-01T22:30:00.000Z');
// 03:00 UTC on 2027-01-02 is 22:00 on 2027-01-01 in America/Bogota (UTC-5).
const BOGOTA_EARLY = new Date('2027-01-02T03:00:00.000Z');

const day = (value: string) => new Date(`${value}T00:00:00.000Z`);

async function levelService(db: ReturnType<typeof mockPrisma>) {
  const moduleRef = await Test.createTestingModule({
    providers: [
      LocalePolicyLevelStructureService,
      { provide: PrismaService, useValue: db },
    ],
  }).compile();
  return moduleRef.get(LocalePolicyLevelStructureService);
}

async function subjectService(db: ReturnType<typeof mockPrisma>) {
  const moduleRef = await Test.createTestingModule({
    providers: [
      LocalePolicySubjectService,
      { provide: PrismaService, useValue: db },
    ],
  }).compile();
  return moduleRef.get(LocalePolicySubjectService);
}

describe('BP-GLOBAL-AC-006 school-local effective dates', () => {
  describe('[BP-GLOBAL-AC-006 BP-ACADEMIC-LEVEL-001] version in force today', () => {
    it('[BP-GLOBAL-AC-006 BP-ACADEMIC-LEVEL-001] a UTC+3 school at 22:30 UTC is on the next school day, so the version starting that day is in force', async () => {
      const db = mockPrisma();
      db.tenants.findUnique.mockResolvedValue({ timezone: 'Africa/Nairobi' });
      db.academic_level_structures.findFirst.mockResolvedValue(
        structureRow({ version_no: 2, effective_from: day('2027-01-02') }),
      );
      const service = await levelService(db);

      const result = await service.inForceToday(
        actorInSchool(),
        SCHOOL,
        NAIROBI_LATE,
      );

      expect(result.on_date).toBe('2027-01-02');
      expect(result.version?.version_no).toBe(2);
      expect(db.tenants.findUnique).toHaveBeenCalledWith(
        expect.objectContaining({ where: { id: TENANT } }),
      );
      expect(db.academic_level_structures.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            tenant_id: TENANT,
            organization_id: SCHOOL,
            effective_from: { lte: day('2027-01-02') },
          }),
        }),
      );
    });

    it('[BP-GLOBAL-AC-006 BP-ACADEMIC-LEVEL-001] a UTC-5 school at 03:00 UTC is still on the previous school day, so the version starting the next UTC day is not yet in force', async () => {
      const db = mockPrisma();
      db.tenants.findUnique.mockResolvedValue({ timezone: 'America/Bogota' });
      db.academic_level_structures.findFirst.mockResolvedValue(
        structureRow({ version_no: 1, effective_from: day('2026-12-01') }),
      );
      const service = await levelService(db);

      const result = await service.inForceToday(
        actorInSchool(),
        SCHOOL,
        BOGOTA_EARLY,
      );

      expect(result.on_date).toBe('2027-01-01');
      expect(result.version?.version_no).toBe(1);
      expect(db.academic_level_structures.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            effective_from: { lte: day('2027-01-01') },
          }),
        }),
      );
    });
  });

  describe('[BP-GLOBAL-AC-006 BP-ACADEMIC-SUBJECT-001] versions in force today', () => {
    it('[BP-GLOBAL-AC-006 BP-ACADEMIC-SUBJECT-001] a UTC+3 school at 22:30 UTC is on the next school day, so the subject version starting that day is in force', async () => {
      const db = mockPrisma();
      db.tenants.findUnique.mockResolvedValue({ timezone: 'Africa/Nairobi' });
      db.academic_subject_versions.findMany.mockResolvedValue([
        subjectRow({ version_no: 2, effective_from: day('2027-01-02') }),
      ]);
      const service = await subjectService(db);

      const page = await service.inForceToday(
        actorInSchool(),
        SCHOOL,
        25,
        undefined,
        NAIROBI_LATE,
      );

      expect(page.on_date).toBe('2027-01-02');
      expect(page.data.map((s) => s.version_no)).toEqual([2]);
      expect(page.data[0].effective_from).toBe('2027-01-02');
      expect(db.academic_subject_versions.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            tenant_id: TENANT,
            organization_id: SCHOOL,
            effective_from: { lte: day('2027-01-02') },
          }),
        }),
      );
    });

    it('[BP-GLOBAL-AC-006 BP-ACADEMIC-SUBJECT-001] a UTC-5 school at 03:00 UTC is still on the previous school day, so the subject version starting the next UTC day is not yet in force', async () => {
      const db = mockPrisma();
      db.tenants.findUnique.mockResolvedValue({ timezone: 'America/Bogota' });
      db.academic_subject_versions.findMany.mockResolvedValue([
        subjectRow({ version_no: 1, effective_from: day('2026-12-01') }),
      ]);
      const service = await subjectService(db);

      const page = await service.inForceToday(
        actorInSchool(),
        SCHOOL,
        25,
        undefined,
        BOGOTA_EARLY,
      );

      expect(page.on_date).toBe('2027-01-01');
      expect(db.academic_subject_versions.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            effective_from: { lte: day('2027-01-01') },
          }),
        }),
      );
    });
    it('[BP-GLOBAL-AC-006 BP-ACADEMIC-SUBJECT-001] an archived version with no recorded end is in force on no date: the read only takes an active open version or a version with an end after the date', async () => {
      const db = mockPrisma();
      db.tenants.findUnique.mockResolvedValue({ timezone: 'Africa/Nairobi' });
      db.academic_subject_versions.findMany.mockResolvedValue([]);
      const service = await subjectService(db);

      await service.inForceToday(
        actorInSchool(),
        SCHOOL,
        25,
        undefined,
        NAIROBI_LATE,
      );

      expect(db.academic_subject_versions.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            OR: [
              { status: 'active', effective_to: null },
              { effective_to: { gt: day('2027-01-02') } },
            ],
          }),
        }),
      );
    });
  });

  describe('[BP-GLOBAL-AC-006 BP-ACADEMIC-SUBJECT-001] window changes', () => {
    it('[BP-GLOBAL-AC-006 BP-ACADEMIC-SUBJECT-001] supersede closes the prior version on the new version school date and starts the new one there', async () => {
      // Published on the new version's school day: a later start is refused (BM-085).
      jest.useFakeTimers({
        now: new Date('2027-01-02T12:00:00.000Z'),
        doNotFake: ['nextTick', 'setImmediate', 'setTimeout', 'queueMicrotask'],
      });
      const db = mockPrisma();
      withSchoolAndVariant(db);
      db.academic_subject_versions.findFirst
        .mockResolvedValueOnce(
          subjectRow({ effective_from: day('2026-06-01') }),
        )
        .mockResolvedValueOnce(null);
      db.academic_subject_versions.create.mockResolvedValue(
        subjectRow({
          id: 'v2',
          version_no: 2,
          effective_from: day('2027-01-02'),
        }),
      );
      const service = await subjectService(db);

      await service.supersede(actorInSchool(), SUBJECT, SCHOOL, {
        intent_id: 'intent-ac006-supersede',
        base_version_no: 1,
        name: 'Mathematics',
        curriculum_version: '2028',
        schema_variant_id: VARIANT,
        effective_from: '2027-01-02',
      });

      expect(db.academic_subject_versions.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          data: { status: 'superseded', effective_to: day('2027-01-02') },
        }),
      );
      expect(db.academic_subject_versions.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            version_no: 2,
            effective_from: day('2027-01-02'),
          }),
        }),
      );
      jest.useRealTimers();
    });

    it('[BP-GLOBAL-AC-006 BP-ACADEMIC-SUBJECT-001] archive with no end date ends the version on the school date of the request', async () => {
      const db = mockPrisma();
      db.tenants.findUnique.mockResolvedValue({ timezone: 'America/Bogota' });
      db.academic_subject_versions.findFirst
        .mockResolvedValueOnce(
          subjectRow({ effective_from: day('2026-06-01') }),
        )
        .mockResolvedValueOnce(
          subjectRow({ status: 'archived', effective_to: day('2027-01-01') }),
        );
      const service = await subjectService(db);
      jest.useFakeTimers().setSystemTime(BOGOTA_EARLY);
      try {
        await service.archive(actorInSchool(), SUBJECT, SCHOOL, {
          intent_id: 'intent-ac006-archive',
          base_version_no: 1,
        });

        expect(db.academic_subject_versions.updateMany).toHaveBeenCalledWith(
          expect.objectContaining({
            data: { status: 'archived', effective_to: day('2027-01-01') },
          }),
        );
      } finally {
        jest.useRealTimers();
      }
    });

    it('[BP-GLOBAL-AC-006 BP-ACADEMIC-SUBJECT-001] archive refuses an end on or before the version start, with no write', async () => {
      const db = mockPrisma();
      db.academic_subject_versions.findFirst.mockResolvedValueOnce(
        subjectRow({ effective_from: day('2027-01-02') }),
      );
      const service = await subjectService(db);

      await expect(
        service.archive(actorInSchool(), SUBJECT, SCHOOL, {
          intent_id: 'intent-ac006-archive-bad',
          base_version_no: 1,
          effective_to: '2027-01-02',
        }),
      ).rejects.toMatchObject({
        refusal: 'EFFECTIVE_DATE_NOT_AFTER_CURRENT',
      });
      expect(db.academic_subject_versions.updateMany).not.toHaveBeenCalled();
    });
  });
});
