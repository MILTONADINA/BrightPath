import { AcademicCalendarVersionService } from './academic-calendar-version.service';
import {
  ACTOR,
  INTENT,
  SCHOOL_SCOPE,
  TENANT,
  YEAR,
  prismaDouble,
} from './academic-versions-fixture.spec-helper';

const year = {
  start_date: new Date('2027-01-01T00:00:00Z'),
  end_date: new Date('2027-12-31T00:00:00Z'),
};
const draftRow = {
  id: 'v2',
  academic_year_id: YEAR,
  version_no: 2,
  status: 'draft',
  published_at: null,
  intent_id: null,
  intent_digest: null,
  publish_intent_id: null,
};
const stored = (n: number, starts: string, ends: string) => ({
  version_id: 'v2',
  term_no: n,
  label: `Term ${n}`,
  starts_on: new Date(`${starts}T00:00:00Z`),
  ends_on: new Date(`${ends}T00:00:00Z`),
});
const badTerms = [
  stored(1, '2027-01-06', '2027-05-01'),
  stored(2, '2027-04-26', '2028-01-10'),
];

describe('BP-ACADEMIC-CALENDAR-001 FR-004 draft errors are visible and publication is deliberate', () => {
  const build = (terms = badTerms) =>
    prismaDouble({
      academic_calendar_versions: {
        findFirst: jest.fn().mockResolvedValue(draftRow),
      },
      academic_years: { findFirst: jest.fn().mockResolvedValue(year) },
      academic_calendar_terms: { findMany: jest.fn().mockResolvedValue(terms) },
    });

  it('BP-ACADEMIC-CALENDAR-001 FR-004: the editor reads every error of a stored draft without anything being written', async () => {
    const prisma = build();
    const out = await new AcademicCalendarVersionService(prisma).validation(
      ACTOR,
      TENANT,
      SCHOOL_SCOPE,
      'v2',
    );
    expect(out).toMatchObject({ id: 'v2', status: 'draft' });
    expect(out.errors).toEqual([
      { code: 'TERM_OUTSIDE_YEAR', term_no: 2 },
      { code: 'TERMS_OVERLAP', term_no: 1, other_term_no: 2 },
    ]);
    expect((prisma as any).$transaction).not.toHaveBeenCalled();
    expect((prisma as any).$executeRaw).not.toHaveBeenCalled();
  });

  it('BP-ACADEMIC-CALENDAR-001 FR-004: publishing an invalid draft is refused with the full list and preserves the published version', async () => {
    const prisma = build();
    await expect(
      new AcademicCalendarVersionService(prisma).publish(
        ACTOR,
        TENANT,
        SCHOOL_SCOPE,
        'v2',
        { intent_id: INTENT, supersedes_version_id: 'v1' },
      ),
    ).rejects.toMatchObject({
      response: expect.objectContaining({
        code: 'ACADEMIC_CALENDAR_DRAFT_INVALID',
        details: {
          errors: [
            { code: 'TERM_OUTSIDE_YEAR', term_no: 2 },
            { code: 'TERMS_OVERLAP', term_no: 1, other_term_no: 2 },
          ],
        },
      }),
    });
    // No lock, no claim, no publish function: the published version is untouched.
    expect((prisma as any).$transaction).not.toHaveBeenCalled();
    expect(
      (prisma as any).academic_calendar_versions.updateMany,
    ).not.toHaveBeenCalled();
  });

  it('BP-ACADEMIC-CALENDAR-001 FR-004: a draft with no terms cannot be published and the validation endpoint says NO_TERMS', async () => {
    const prisma = build([]);
    const service = new AcademicCalendarVersionService(prisma);
    expect(
      (await service.validation(ACTOR, TENANT, SCHOOL_SCOPE, 'v2')).errors,
    ).toEqual([{ code: 'NO_TERMS', term_no: null }]);
    await expect(
      service.publish(ACTOR, TENANT, SCHOOL_SCOPE, 'v2', { intent_id: INTENT }),
    ).rejects.toMatchObject({
      response: expect.objectContaining({
        code: 'ACADEMIC_CALENDAR_DRAFT_INVALID',
      }),
    });
  });

  it('BP-ACADEMIC-CALENDAR-001 FR-004: a draft of a sibling school or another tenant is not found, so its errors are never shown', async () => {
    const prisma = prismaDouble({
      academic_calendar_versions: {
        findFirst: jest.fn().mockResolvedValue(null),
      },
    });
    await expect(
      new AcademicCalendarVersionService(prisma).validation(
        ACTOR,
        TENANT,
        SCHOOL_SCOPE,
        'foreign',
      ),
    ).rejects.toMatchObject({
      response: expect.objectContaining({ code: 'ACADEMIC_VERSION_NOT_FOUND' }),
    });
  });

  it.each([
    ['CBC three-term shape', 'tertiary', 3],
    ['KCSE term shape', 'tvet', 3],
    ['WAEC term shape', 'university', 3],
    ['term examples with an unknown institution level', null, 3],
  ])(
    'BP-ACADEMIC-CALENDAR-001 FR-004: the %s example does not configure a %s institution',
    async (_label, level, count) => {
      const prisma = prismaDouble({
        tenants: {
          findUnique: jest
            .fn()
            .mockResolvedValue(level === null ? null : { type: level }),
        },
      });
      const terms = Array.from({ length: count }, (_, i) => ({
        term_no: i + 1,
        label: `Term ${i + 1}`,
        starts_on: `2027-0${i * 3 + 1}-06`,
        ends_on: `2027-0${i * 3 + 3}-20`,
      }));
      await expect(
        new AcademicCalendarVersionService(prisma).createDraft(
          ACTOR,
          TENANT,
          SCHOOL_SCOPE,
          { intent_id: INTENT, academic_year_id: YEAR, terms },
        ),
      ).rejects.toMatchObject({
        response: expect.objectContaining({
          code: 'ACADEMIC_INSTITUTION_MODEL_UNAVAILABLE',
        }),
      });
      expect((prisma as any).$transaction).not.toHaveBeenCalled();
      expect((prisma as any).academic_years.findFirst).not.toHaveBeenCalled();
    },
  );
});
