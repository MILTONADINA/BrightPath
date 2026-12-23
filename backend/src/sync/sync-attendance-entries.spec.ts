import { upsertSyncedAttendanceEntries } from './sync-attendance-entries';
import { latestCorrection } from '../attendance/attendance-effective-mark.helper';

const CAPTURED_DAY = new Date('2026-02-10T00:00:00.000Z');

describe('upsertSyncedAttendanceEntries INV-TRUTH-004 completeness', () => {
  function makeTx() {
    return {
      students: {
        findMany: jest
          .fn()
          .mockImplementation(({ where }: any) =>
            Promise.resolve((where.id?.in ?? []).map((id: string) => ({ id }))),
          ),
      },
      class_sections: {
        findMany: jest.fn().mockResolvedValue(
          Array.from({ length: 200 }, (_, index) => ({
            id: `section-${index}`,
          })),
        ),
      },
      student_enrollments: {
        findMany: jest.fn().mockImplementation(({ where }: any) =>
          Promise.resolve(
            (where.student_id?.in ?? []).map((student_id: string) => ({
              student_id,
            })),
          ),
        ),
      },
      attendance_entries: {
        findMany: jest.fn().mockResolvedValue([]),
        update: jest.fn().mockResolvedValue({}),
        createMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
    } as any;
  }

  it('keeps an enrollment beyond the old section cap visible', async () => {
    const tx = makeTx();
    tx.student_enrollments.findMany.mockImplementation(({ where }: any) =>
      Promise.resolve(
        where.class_sections ? [{ student_id: 'student-late' }] : [],
      ),
    );

    await expect(
      upsertSyncedAttendanceEntries(
        tx,
        [{ student_id: 'student-late', status: 'present' }],
        'record-1',
        'tenant-1',
        'org-1',
        'class-1',
        CAPTURED_DAY,
      ),
    ).resolves.toBeUndefined();
    expect(tx.class_sections.findMany).not.toHaveBeenCalled();
    expect(tx.attendance_entries.createMany).toHaveBeenCalledWith({
      data: [
        expect.objectContaining({
          student_id: 'student-late',
          attendance_record_id: 'record-1',
          organization_id: 'org-1',
        }),
      ],
    });
  });

  it('narrows the existing-entry read before treating its Map as complete', async () => {
    const tx = makeTx();
    tx.attendance_entries.findMany.mockImplementation(({ where }: any) =>
      Promise.resolve(
        where.student_id?.in
          ? [{ id: 'existing-late', student_id: 'student-late' }]
          : Array.from({ length: 500 }, (_, index) => ({
              id: `unrelated-${index}`,
              student_id: `unrelated-${index}`,
            })),
      ),
    );

    await upsertSyncedAttendanceEntries(
      tx,
      [{ student_id: 'student-late', status: 'absent' }],
      'record-1',
      'tenant-1',
      'org-1',
      'class-1',
      CAPTURED_DAY,
    );

    expect(tx.attendance_entries.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          id: 'existing-late',
          tenant_id: 'tenant-1',
          organization_id: 'org-1',
        },
      }),
    );
    expect(tx.attendance_entries.createMany).not.toHaveBeenCalled();
    expect(tx.attendance_entries.findMany).toHaveBeenCalledWith({
      where: {
        attendance_record_id: 'record-1',
        student_id: { in: ['student-late'] },
        tenant_id: 'tenant-1',
        organization_id: 'org-1',
      },
      select: {
        id: true,
        student_id: true,
        status: true,
        attendance_entry_corrections: latestCorrection('tenant-1'),
      },
    });
  });

  it('reads past duplicate enrollment candidates before accepting the sync', async () => {
    const tx = makeTx();
    const candidates = [
      { student_id: 'student-1' },
      { student_id: 'student-1' },
      { student_id: 'student-2' },
    ];
    tx.student_enrollments.findMany.mockImplementation(
      ({ take }: { take?: number }) => {
        const limited = take ? candidates.slice(0, take) : candidates;
        return Promise.resolve(
          limited.filter(
            (row: { student_id: string }, index: number) =>
              limited.findIndex(
                (candidate) => candidate.student_id === row.student_id,
              ) === index,
          ),
        );
      },
    );

    await expect(
      upsertSyncedAttendanceEntries(
        tx,
        [
          { student_id: 'student-1', status: 'present' },
          { student_id: 'student-2', status: 'present' },
        ],
        'record-1',
        'tenant-1',
        'org-1',
        'class-1',
        CAPTURED_DAY,
      ),
    ).resolves.toBeUndefined();
    expect(tx.student_enrollments.findMany.mock.calls[0][0]).not.toHaveProperty(
      'take',
    );
  });

  it('authorizes the captured school day instead of current enrollment status', async () => {
    const tx = makeTx();

    await upsertSyncedAttendanceEntries(
      tx,
      [{ student_id: 'student-transferred-later', status: 'present' }],
      'record-1',
      'tenant-1',
      'org-1',
      'class-1',
      CAPTURED_DAY,
    );

    expect(tx.student_enrollments.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          enrollment_date: { lte: CAPTURED_DAY },
          OR: [
            { completion_date: null },
            { completion_date: { gte: CAPTURED_DAY } },
          ],
          AND: [
            {
              OR: [{ deleted_at: null }, { deleted_at: { gte: CAPTURED_DAY } }],
            },
          ],
        }),
      }),
    );
    const where = tx.student_enrollments.findMany.mock.calls[0][0].where;
    expect(where).not.toHaveProperty('status');
  });
});
