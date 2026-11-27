/**
 * The single-entry write path (AttendanceRecordsService.upsertEntry) must run
 * the SAME enrolment check as the bulk path. The guard was added for the bulk
 * endpoint and its own docstring named the direct endpoints — but it was only
 * ever wired into the bulk service, so a single-entry write could record
 * attendance for a student not enrolled in the record's class.
 */
describe('validateStudentEnrollmentsForClass (DI-free path)', () => {
  const ATTENDANCE_DATE = new Date('2026-02-10T00:00:00.000Z');
  const makePrisma = (sections: string[], enrolled: string[]) =>
    ({
      class_sections: {
        findMany: jest.fn().mockResolvedValue(sections.map((id) => ({ id }))),
      },
      student_enrollments: {
        findMany: jest
          .fn()
          .mockResolvedValue(enrolled.map((student_id) => ({ student_id }))),
      },
    }) as never;

  it('rejects a student with no live enrolment in the class', async () => {
    const { validateStudentEnrollmentsForClass } =
      await import('./attendance-entries-enrollment.helper');
    await expect(
      validateStudentEnrollmentsForClass(
        makePrisma(['sec-1'], []),
        ['stu-1'],
        'class-1',
        'tenant-1',
        ATTENDANCE_DATE,
      ),
    ).rejects.toThrow('not enrolled');
  });

  it('accepts a student who is enrolled', async () => {
    const { validateStudentEnrollmentsForClass } =
      await import('./attendance-entries-enrollment.helper');
    await expect(
      validateStudentEnrollmentsForClass(
        makePrisma(['sec-1'], ['stu-1']),
        ['stu-1'],
        'class-1',
        'tenant-1',
        ATTENDANCE_DATE,
      ),
    ).resolves.toBeUndefined();
  });

  it('rejects when the class has no matching live enrollment', async () => {
    const { validateStudentEnrollmentsForClass } =
      await import('./attendance-entries-enrollment.helper');
    await expect(
      validateStudentEnrollmentsForClass(
        makePrisma([], []),
        ['stu-1'],
        'class-1',
        'tenant-1',
        ATTENDANCE_DATE,
      ),
    ).rejects.toThrow('not enrolled');
  });

  it('INV-TRUTH-004 keeps an enrollment beyond the old section cap visible', async () => {
    const prisma = makePrisma(
      Array.from({ length: 200 }, (_, index) => `sec-${index}`),
      [],
    ) as any;
    prisma.student_enrollments.findMany.mockImplementation(({ where }: any) =>
      Promise.resolve(
        where.class_sections ? [{ student_id: 'student-late' }] : [],
      ),
    );
    const { validateStudentEnrollmentsForClass } =
      await import('./attendance-entries-enrollment.helper');

    await expect(
      validateStudentEnrollmentsForClass(
        prisma,
        ['student-late'],
        'class-1',
        'tenant-1',
        ATTENDANCE_DATE,
      ),
    ).resolves.toBeUndefined();
    expect(prisma.class_sections.findMany).not.toHaveBeenCalled();
  });

  it('INV-TRUTH-004 reads past duplicate enrollment candidates', async () => {
    const prisma = makePrisma([], []) as any;
    const candidates = [
      { student_id: 'stu-1' },
      { student_id: 'stu-1' },
      { student_id: 'stu-2' },
    ];
    prisma.student_enrollments.findMany.mockImplementation(
      ({ take }: { take?: number }) => {
        const limited = take ? candidates.slice(0, take) : candidates;
        return Promise.resolve(
          limited.filter(
            (row, index) =>
              limited.findIndex(
                (candidate) => candidate.student_id === row.student_id,
              ) === index,
          ),
        );
      },
    );
    const { validateStudentEnrollmentsForClass } =
      await import('./attendance-entries-enrollment.helper');

    await expect(
      validateStudentEnrollmentsForClass(
        prisma,
        ['stu-1', 'stu-2'],
        'class-1',
        'tenant-1',
        ATTENDANCE_DATE,
      ),
    ).resolves.toBeUndefined();
    expect(
      prisma.student_enrollments.findMany.mock.calls[0][0],
    ).not.toHaveProperty('take');
  });
});
