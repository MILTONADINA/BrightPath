import { ConflictException } from '@nestjs/common';
import { EnrollmentsQueryService } from './enrollments-query.service';

/**
 * `checkExistingForCreate` is the single-create duplicate guard: the active
 * natural key is (student, academic year) with no section.
 */
describe('EnrollmentsQueryService.checkExistingForCreate', () => {
  const findFirst = jest.fn();
  const service = new EnrollmentsQueryService({
    student_enrollments: { findFirst },
  } as never);

  beforeEach(() => findFirst.mockReset());

  it('returns null when the student has no live enrolment that year', async () => {
    findFirst.mockResolvedValue(null);
    await expect(
      service.checkExistingForCreate('t1', 's1', 'sec-1', 'year-1'),
    ).resolves.toBeNull();
    expect(findFirst.mock.calls[0][0].where).toMatchObject({
      tenant_id: 't1',
      student_id: 's1',
      academic_year_id: 'year-1',
      deleted_at: null,
    });
  });

  it('returns the row for the same section (idempotent retry)', async () => {
    const row = { id: 'e1', class_section_id: 'sec-1' };
    findFirst.mockResolvedValue(row);
    await expect(
      service.checkExistingForCreate('t1', 's1', 'sec-1', 'year-1'),
    ).resolves.toBe(row);
  });

  it('throws ConflictException (409) when the live enrolment is in another section', async () => {
    findFirst.mockResolvedValue({ id: 'e1', class_section_id: 'sec-2' });
    await expect(
      service.checkExistingForCreate('t1', 's1', 'sec-1', 'year-1'),
    ).rejects.toBeInstanceOf(ConflictException);
  });
});
