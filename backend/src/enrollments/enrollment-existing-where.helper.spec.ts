import { existingEnrollmentWhere } from './enrollment-existing-where.helper';

const ARGS = ['t-1', 'stu-1', 'sec-1', 'year-1'] as const;

describe('existingEnrollmentWhere', () => {
  it('write paths pass null and stay tenant-only', () => {
    const where = existingEnrollmentWhere(...ARGS, 'enrolled', null);
    expect(where).toMatchObject({
      tenant_id: 't-1',
      student_id: 'stu-1',
      class_section_id: 'sec-1',
      academic_year_id: 'year-1',
      deleted_at: null,
    });
    expect(where).not.toHaveProperty('students');
  });

  it('the read route adds the student school scope to the same predicate', () => {
    const where = existingEnrollmentWhere(...ARGS, 'enrolled', {
      tenantWide: false,
      organizationIds: ['s-1'],
    });
    expect(where.students).toEqual({
      is: {
        tenant_id: 't-1',
        deleted_at: null,
        organization_id: { in: ['s-1'] },
      },
    });
  });

  it('an array of statuses becomes an IN list', () => {
    expect(
      existingEnrollmentWhere(...ARGS, ['enrolled', 'promoted'], null).status,
    ).toEqual({ in: ['enrolled', 'promoted'] });
  });
});
