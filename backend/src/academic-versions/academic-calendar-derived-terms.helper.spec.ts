import { deriveCalendarTerms } from './academic-calendar-derived-terms.helper';

const SCOPE = {
  tenantId: '11111111-1111-4111-8111-111111111111',
  organizationId: '22222222-2222-4222-8222-222222222222',
  academicYearId: '33333333-3333-4333-8333-333333333333',
  versionId: '44444444-4444-4444-8444-444444444444',
};
const day = (value: string) => new Date(`${value}T00:00:00.000Z`);
const published = {
  term_no: 2,
  label: 'Term 2',
  starts_on: day('2030-04-05'),
  ends_on: day('2030-05-20'),
};

it('BM-085: refuses a publish whose dates overlap a typed term, writing nothing', async () => {
  const create = jest.fn();
  const $executeRaw = jest.fn();
  const tx = {
    academic_calendar_terms: {
      findMany: jest.fn().mockResolvedValue([published]),
    },
    terms: {
      findMany: jest.fn().mockResolvedValue([]),
      findFirst: jest.fn().mockResolvedValue({
        name: 'Typed short term',
        start_date: day('2030-05-01'),
        end_date: day('2030-06-10'),
      }),
      create,
    },
    $executeRaw,
  };
  await expect(deriveCalendarTerms(tx as never, SCOPE)).rejects.toMatchObject({
    response: {
      code: 'ACADEMIC.TERM_COLLISION',
      message: expect.stringContaining(
        'The term "Term 2" would overlap the term "Typed short term"',
      ),
    },
  });
  expect(tx.terms.findFirst).toHaveBeenCalledWith(
    expect.objectContaining({
      where: {
        tenant_id: SCOPE.tenantId,
        retired_at: null,
        AND: [
          {
            OR: [
              {
                start_date: { lte: published.ends_on },
                end_date: { gte: published.starts_on },
              },
            ],
          },
          {
            OR: [
              { source_calendar_organization_id: null },
              {
                academic_year_id: SCOPE.academicYearId,
                source_calendar_organization_id: {
                  not: SCOPE.organizationId,
                },
              },
            ],
          },
        ],
      },
    }),
  );
  expect(create).not.toHaveBeenCalled();
  expect($executeRaw).not.toHaveBeenCalled();
});
