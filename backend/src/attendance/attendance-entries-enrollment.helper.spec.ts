
/**
 * The single-entry write path (AttendanceRecordsService.upsertEntry) must run
 * the SAME enrolment check as the bulk path. The guard was added for the bulk
 * endpoint and its own docstring named the direct endpoints — but it was only
 * ever wired into the bulk service, so a single-entry write could record
 * attendance for a student not enrolled in the record's class.
 */
describe('validateStudentEnrollmentsForClass (DI-free path)', () => {
  const makePrisma = (sections: string[], enrolled: string[]) =>
    ({
      class_sections: {
        findMany: jest
          .fn()
          .mockResolvedValue(sections.map((id) => ({ id }))),
      },
      student_enrollments: {
        findMany: jest
          .fn()
          .mockResolvedValue(enrolled.map((student_id) => ({ student_id }))),
      },
    }) as never;

  it('rejects a student with no live enrolment in the class', async () => {
    const { validateStudentEnrollmentsForClass } = await import(
      './attendance-entries-enrollment.helper'
    );
    await expect(
      validateStudentEnrollmentsForClass(
        makePrisma(['sec-1'], []),
        ['stu-1'],
        'class-1',
        'tenant-1',
      ),
    ).rejects.toThrow('not enrolled');
  });

  it('accepts a student who is enrolled', async () => {
    const { validateStudentEnrollmentsForClass } = await import(
      './attendance-entries-enrollment.helper'
    );
    await expect(
      validateStudentEnrollmentsForClass(
        makePrisma(['sec-1'], ['stu-1']),
        ['stu-1'],
        'class-1',
        'tenant-1',
      ),
    ).resolves.toBeUndefined();
  });

  // student_enrollments keys on class_section_id, so a class with no sections
  // can have no enrolments — it must reject, not silently pass.
  it('rejects when the class has no sections at all', async () => {
    const { validateStudentEnrollmentsForClass } = await import(
      './attendance-entries-enrollment.helper'
    );
    await expect(
      validateStudentEnrollmentsForClass(
        makePrisma([], ['stu-1']),
        ['stu-1'],
        'class-1',
        'tenant-1',
      ),
    ).rejects.toThrow('not enrolled');
  });
});
