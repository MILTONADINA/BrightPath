import { validateCalendarTerms } from './academic-calendar-validation.helper';
import { AcademicCalendarVersionService } from './academic-calendar-version.service';
import {
  ACTOR,
  INTENT,
  SCHOOL_SCOPE,
  TENANT,
  YEAR,
  prismaDouble,
} from './academic-versions-fixture.spec-helper';

/**
 * FR-004 (BP-BLUEPRINT-0173-R01, BP-BLUEPRINT-0351-R03): draft errors are visible,
 * publication is a deliberate validated action, and term-shaped curriculum examples
 * never configure a tertiary or TVET institution.
 */
describe('FR-004 calendar draft errors and deliberate publication', () => {
  const year = { start: '2027-01-01', end: '2027-12-31' };

  it('reports every draft error together', () => {
    const errors = validateCalendarTerms(
      [
        {
          term_no: 1,
          label: 'A',
          starts_on: '2026-12-01',
          ends_on: '2027-02-01',
        },
        {
          term_no: 1,
          label: 'B',
          starts_on: '2027-03-01',
          ends_on: '2027-02-01',
        },
      ],
      year,
    );
    expect(errors.map((e) => e.code).sort()).toEqual(
      ['TERM_DATES_REVERSED', 'TERM_NO_DUPLICATE', 'TERM_OUTSIDE_YEAR'].sort(),
    );
  });

  it('an empty draft cannot be published', () => {
    expect(validateCalendarTerms([], year)).toEqual([
      { code: 'NO_TERMS', term_no: null },
    ]);
  });

  it('publishing a non-draft version is refused', async () => {
    const prisma = prismaDouble({
      academic_calendar_versions: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'v1',
          academic_year_id: YEAR,
          version_no: 1,
          status: 'published',
          published_at: new Date(),
          intent_id: null,
          intent_digest: null,
          publish_intent_id: null,
        }),
      },
    });
    await expect(
      new AcademicCalendarVersionService(prisma).publish(
        ACTOR,
        TENANT,
        SCHOOL_SCOPE,
        'v1',
        { intent_id: INTENT },
      ),
    ).rejects.toMatchObject({
      response: expect.objectContaining({
        code: 'ACADEMIC_CALENDAR_NOT_DRAFT',
      }),
    });
  });

  it.each(['tvet', 'tertiary', 'university', 'postgraduate'])(
    'a %s institution cannot draft a term-shaped school calendar',
    async (level) => {
      const prisma = prismaDouble({
        schools: { findFirst: jest.fn().mockResolvedValue({ level }) },
      });
      await expect(
        new AcademicCalendarVersionService(prisma).createDraft(
          ACTOR,
          TENANT,
          SCHOOL_SCOPE,
          {
            intent_id: INTENT,
            academic_year_id: YEAR,
            terms: [
              {
                term_no: 1,
                label: 'Term 1',
                starts_on: '2027-01-06',
                ends_on: '2027-04-02',
              },
            ],
          },
        ),
      ).rejects.toMatchObject({
        response: expect.objectContaining({
          code: 'ACADEMIC_INSTITUTION_MODEL_UNAVAILABLE',
          details: expect.objectContaining({
            outcome: 'UNAVAILABLE',
            institution_level: level,
          }),
        }),
      });
    },
  );
});
