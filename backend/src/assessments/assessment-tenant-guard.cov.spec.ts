import { assertAssessmentRefsInTenant } from './assessment-tenant-guard';

describe('assertAssessmentRefsInTenant', () => {
  it('checks the term against the caller tenant', async () => {
    const prisma = {
      subjects: { findFirst: jest.fn().mockResolvedValue({ id: 'sub-1' }) },
      class_sections: {
        findFirst: jest.fn().mockResolvedValue({ id: 'sec-1' }),
      },
      terms: { findFirst: jest.fn().mockResolvedValue({ id: 'term-1' }) },
      courses: { findFirst: jest.fn().mockResolvedValue({ id: 'course-1' }) },
    };
    await assertAssessmentRefsInTenant(prisma as never, 'tenant-1', {
      subject_id: 'sub-1',
      class_section_id: 'sec-1',
      term_id: 'term-1',
      course_id: 'course-1',
    });
    expect(prisma.terms.findFirst).toHaveBeenCalledWith({
      where: { id: 'term-1', tenant_id: 'tenant-1' },
      select: { id: true },
    });
  });
});
