import { listParentChildAssignments } from './assignment-parent-read.helper';

describe('listParentChildAssignments', () => {
  const prisma = {
    lms_assignments: { findMany: jest.fn() },
  } as any;

  afterEach(() => jest.clearAllMocks());

  const row = (id: string) => ({
    id,
    tenant_id: 'tenant-1',
    is_published: true,
    courses: null,
    classes: null,
    assignment_submissions: [],
  });

  it('derives the child feed from active enrollment inside the JWT tenant', async () => {
    prisma.lms_assignments.findMany.mockResolvedValue([row('assignment-1')]);

    const result = await listParentChildAssignments(
      prisma,
      'tenant-1',
      'student-1',
    );

    expect(result).toEqual([
      expect.objectContaining({
        id: 'assignment-1',
        status: 'published',
        my_submission: null,
      }),
    ]);
    expect(prisma.lms_assignments.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          tenant_id: 'tenant-1',
          is_published: true,
          classes: {
            is: {
              class_sections: {
                some: {
                  tenant_id: 'tenant-1',
                  student_enrollments: {
                    some: expect.objectContaining({
                      tenant_id: 'tenant-1',
                      student_id: 'student-1',
                      deleted_at: null,
                    }),
                  },
                },
              },
            },
          },
        },
      }),
    );
  });

  it('does not mistake one full page for a complete child feed', async () => {
    prisma.lms_assignments.findMany
      .mockResolvedValueOnce(
        Array.from({ length: 1000 }, (_, index) => row(`assignment-${index}`)),
      )
      .mockResolvedValueOnce([row('assignment-1000')]);

    const result = await listParentChildAssignments(
      prisma,
      'tenant-1',
      'student-1',
    );

    expect(result).toHaveLength(1001);
    expect(prisma.lms_assignments.findMany).toHaveBeenCalledTimes(2);
    expect(prisma.lms_assignments.findMany.mock.calls[1][0]).toMatchObject({
      cursor: { id: 'assignment-999' },
      skip: 1,
      take: 1000,
    });
  });
});
