import { BadRequestException, ConflictException } from '@nestjs/common';
import { assertNoTimetableConflicts } from './timetable-conflict-guard';

describe('assertNoTimetableConflicts — set-based committed check', () => {
  let prisma: any;

  const mondayMorning = {
    timetable_id: 'tt-1',
    class_section_id: 'section-1',
    subject_id: 'subject-1',
    teacher_id: 'teacher-1',
    day_of_week: 'monday',
    period_number: 1,
    start_time: '08:00',
    end_time: '09:00',
    room: null,
  };

  beforeEach(() => {
    prisma = {
      timetable_entries: {
        findMany: jest.fn().mockResolvedValue([]),
        // Kept only as a regression sentinel: the committed write-path guard
        // must never return to one sequential count round-trip per entry.
        count: jest.fn().mockResolvedValue(0),
      },
    };
  });

  it('uses one candidate query for a multi-entry batch with deduplicated scopes', async () => {
    await assertNoTimetableConflicts(prisma, 'tenant-1', [
      mondayMorning,
      {
        ...mondayMorning,
        class_section_id: 'section-2',
        teacher_id: 'teacher-2',
        period_number: 2,
        start_time: '09:00',
        end_time: '10:00',
      },
      {
        ...mondayMorning,
        day_of_week: 'tuesday',
        period_number: 3,
      },
      {
        ...mondayMorning,
        timetable_id: 'tt-2',
        class_section_id: 'section-3',
        teacher_id: 'teacher-3',
        period_number: 4,
      },
    ]);

    expect(prisma.timetable_entries.findMany).toHaveBeenCalledTimes(1);
    expect(prisma.timetable_entries.count).not.toHaveBeenCalled();
    expect(prisma.timetable_entries.findMany).toHaveBeenCalledWith({
      where: {
        tenant_id: 'tenant-1',
        OR: [
          { timetable_id: 'tt-1', day_of_week: 'monday' },
          { timetable_id: 'tt-1', day_of_week: 'tuesday' },
          { timetable_id: 'tt-2', day_of_week: 'monday' },
        ],
        AND: [
          {
            OR: [
              { class_section_id: 'section-1' },
              { class_section_id: 'section-2' },
              { class_section_id: 'section-3' },
              { teacher_id: 'teacher-1' },
              { teacher_id: 'teacher-2' },
              { teacher_id: 'teacher-3' },
            ],
          },
        ],
      },
      select: {
        timetable_id: true,
        class_section_id: true,
        teacher_id: true,
        day_of_week: true,
        period_number: true,
        start_time: true,
        end_time: true,
        room: true,
      },
    });
  });

  it('rejects a time overlap against committed @db.Time Date values with the existing message', async () => {
    prisma.timetable_entries.findMany.mockResolvedValue([
      {
        timetable_id: 'tt-1',
        class_section_id: 'section-2',
        teacher_id: 'teacher-1',
        day_of_week: 'monday',
        period_number: 2,
        start_time: new Date('1970-01-01T08:30:00Z'),
        end_time: new Date('1970-01-01T09:30:00Z'),
        room: null,
      },
    ]);

    try {
      await assertNoTimetableConflicts(prisma, 'tenant-1', [mondayMorning]);
      throw new Error('expected committed timetable conflict');
    } catch (error) {
      expect(error).toBeInstanceOf(ConflictException);
      expect((error as Error).message).toBe(
        'Timetable slot conflicts with an existing entry (teacher, class or room double-booked)',
      );
    }
  });

  it('preserves @db.Time sub-minute precision at an overlap boundary', async () => {
    prisma.timetable_entries.findMany.mockResolvedValue([
      {
        timetable_id: 'tt-1',
        class_section_id: 'section-1',
        teacher_id: 'teacher-2',
        day_of_week: 'monday',
        period_number: 2,
        start_time: new Date('1970-01-01T08:00:00Z'),
        end_time: new Date('1970-01-01T08:40:30Z'),
        room: null,
      },
    ]);

    await expect(
      assertNoTimetableConflicts(prisma, 'tenant-1', [
        {
          ...mondayMorning,
          period_number: 1,
          start_time: '08:40',
          end_time: '09:00',
        },
      ]),
    ).rejects.toThrow(ConflictException);
  });

  it('keeps equal-period room conflicts even when the time ranges do not overlap', async () => {
    prisma.timetable_entries.findMany.mockResolvedValue([
      {
        timetable_id: 'tt-1',
        class_section_id: 'section-2',
        teacher_id: 'teacher-2',
        day_of_week: 'monday',
        period_number: 1,
        start_time: new Date('1970-01-01T12:00:00Z'),
        end_time: new Date('1970-01-01T13:00:00Z'),
        room: 'Lab 1',
      },
    ]);

    await expect(
      assertNoTimetableConflicts(prisma, 'tenant-1', [
        { ...mondayMorning, room: ' Lab 1 ' },
      ]),
    ).rejects.toThrow(ConflictException);
  });

  it('keeps half-open boundary semantics for committed rows', async () => {
    prisma.timetable_entries.findMany.mockResolvedValue([
      {
        timetable_id: 'tt-1',
        class_section_id: 'section-1',
        teacher_id: 'teacher-2',
        day_of_week: 'monday',
        period_number: 2,
        start_time: new Date('1970-01-01T09:00:00Z'),
        end_time: new Date('1970-01-01T10:00:00Z'),
        room: null,
      },
    ]);

    await expect(
      assertNoTimetableConflicts(prisma, 'tenant-1', [mondayMorning]),
    ).resolves.toBeUndefined();
  });

  it('does not trim a committed room and create a cross-batch false conflict', async () => {
    prisma.timetable_entries.findMany.mockResolvedValue([
      {
        timetable_id: 'tt-1',
        class_section_id: 'section-2',
        teacher_id: 'teacher-2',
        day_of_week: 'monday',
        period_number: 2,
        start_time: new Date('1970-01-01T08:30:00Z'),
        end_time: new Date('1970-01-01T09:30:00Z'),
        room: ' Lab 1 ',
      },
    ]);

    await expect(
      assertNoTimetableConflicts(prisma, 'tenant-1', [
        { ...mondayMorning, room: 'Lab 1' },
        {
          ...mondayMorning,
          class_section_id: 'section-2',
          teacher_id: 'teacher-2',
          period_number: 3,
          start_time: '12:00',
          end_time: '13:00',
          room: null,
        },
      ]),
    ).resolves.toBeUndefined();
  });

  it('rejects out-of-range HH:MM before querying committed rows', async () => {
    prisma.timetable_entries.findMany.mockResolvedValue([
      {
        ...mondayMorning,
        start_time: new Date('1970-01-01T08:00:00Z'),
        end_time: new Date('1970-01-01T09:00:00Z'),
      },
    ]);

    await expect(
      assertNoTimetableConflicts(prisma, 'tenant-1', [
        {
          ...mondayMorning,
          start_time: '25:00',
          end_time: '26:00',
        },
      ]),
    ).rejects.toEqual(new BadRequestException('Invalid time value'));
    expect(prisma.timetable_entries.findMany).not.toHaveBeenCalled();
  });

  it('excludes the update row id in the candidate query', async () => {
    await assertNoTimetableConflicts(
      prisma,
      'tenant-1',
      [mondayMorning],
      'entry-1',
    );

    expect(prisma.timetable_entries.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: 'tenant-1',
          id: { not: 'entry-1' },
        }),
      }),
    );
    expect(prisma.timetable_entries.count).not.toHaveBeenCalled();
  });

  it('checks EVERY committed row inside one timetable+day bucket, not just the first', async () => {
    // Both rows share the (timetable, day) scope key. If the per-scope bucket
    // kept only one row, the real double-booking below would be skipped and the
    // write would persist a teacher/class clash.
    prisma.timetable_entries.findMany.mockResolvedValue([
      {
        timetable_id: 'tt-1',
        class_section_id: 'section-9',
        teacher_id: 'teacher-9',
        day_of_week: 'monday',
        period_number: 5,
        start_time: new Date('1970-01-01T12:00:00Z'),
        end_time: new Date('1970-01-01T13:00:00Z'),
        room: null,
      },
      {
        timetable_id: 'tt-1',
        class_section_id: 'section-1',
        teacher_id: 'teacher-2',
        day_of_week: 'monday',
        period_number: 2,
        start_time: new Date('1970-01-01T08:30:00Z'),
        end_time: new Date('1970-01-01T09:30:00Z'),
        room: null,
      },
    ]);

    await expect(
      assertNoTimetableConflicts(prisma, 'tenant-1', [mondayMorning]),
    ).rejects.toThrow(
      'Timetable slot conflicts with an existing entry (teacher, class or room double-booked)',
    );
  });

  it('cannot fabricate a conflict from an unparseable committed @db.Time value', async () => {
    prisma.timetable_entries.findMany.mockResolvedValue([
      {
        timetable_id: 'tt-1',
        class_section_id: 'section-1',
        teacher_id: 'teacher-2',
        day_of_week: 'monday',
        period_number: 2,
        start_time: new Date('not-a-time'),
        end_time: new Date('not-a-time'),
        room: null,
      },
    ]);

    // Same class, different period: the decision rests entirely on the times,
    // and an unreadable stored time must not be treated as "overlaps always".
    await expect(
      assertNoTimetableConflicts(prisma, 'tenant-1', [mondayMorning]),
    ).resolves.toBeUndefined();
  });

  it('skips an entry whose time is blank instead of sending it to SQL', async () => {
    await expect(
      assertNoTimetableConflicts(prisma, 'tenant-1', [
        { ...mondayMorning, start_time: '', end_time: '' },
      ]),
    ).resolves.toBeUndefined();
    expect(prisma.timetable_entries.findMany).not.toHaveBeenCalled();
  });

  it('excludes a timeless entry from the candidate query and from intra-batch overlap', async () => {
    await assertNoTimetableConflicts(prisma, 'tenant-1', [
      {
        ...mondayMorning,
        teacher_id: 'teacher-timeless',
        period_number: 1,
        start_time: undefined,
        end_time: undefined,
      },
      {
        ...mondayMorning,
        teacher_id: 'teacher-9',
        period_number: 2,
        start_time: '09:00',
        end_time: '10:00',
      },
    ]);

    // The timeless row shares section-1 with the second entry, so it would have
    // 409'd if a missing time compared as an overlap; and its teacher must not
    // widen the committed-candidate predicate either.
    expect(prisma.timetable_entries.findMany).toHaveBeenCalledTimes(1);
    expect(
      prisma.timetable_entries.findMany.mock.calls[0][0].where.AND,
    ).toEqual([
      {
        OR: [{ class_section_id: 'section-1' }, { teacher_id: 'teacher-9' }],
      },
    ]);
  });

  it('queries on room alone for an entry with neither a class nor a teacher', async () => {
    prisma.timetable_entries.findMany.mockResolvedValue([
      {
        timetable_id: 'tt-1',
        class_section_id: 'section-7',
        teacher_id: 'teacher-7',
        day_of_week: 'monday',
        period_number: 4,
        start_time: new Date('1970-01-01T08:15:00Z'),
        end_time: new Date('1970-01-01T09:15:00Z'),
        room: 'Lab 2',
      },
    ]);

    await expect(
      assertNoTimetableConflicts(prisma, 'tenant-1', [
        {
          ...mondayMorning,
          class_section_id: null,
          teacher_id: null,
          period_number: 9,
          room: 'Lab 2',
        },
      ]),
    ).rejects.toThrow(ConflictException);
    // R78: the room predicate has to survive on its own, otherwise a room-only
    // booking would be checked against an unfiltered candidate set (or none).
    expect(
      prisma.timetable_entries.findMany.mock.calls[0][0].where.AND,
    ).toEqual([{ OR: [{ room: 'Lab 2' }] }]);
  });

  it('rejects a malformed time string with 400 rather than a false 409', async () => {
    await expect(
      assertNoTimetableConflicts(prisma, 'tenant-1', [
        {
          ...mondayMorning,
          period_number: 1,
          start_time: 'noon',
          end_time: 'midnight',
        },
        {
          ...mondayMorning,
          period_number: 2,
          start_time: '08:00',
          end_time: '09:00',
        },
      ]),
    ).rejects.toEqual(new BadRequestException('Invalid time value'));
    expect(prisma.timetable_entries.findMany).not.toHaveBeenCalled();
  });

  it('keeps the existing intra-batch conflict message without querying committed rows', async () => {
    try {
      await assertNoTimetableConflicts(prisma, 'tenant-1', [
        mondayMorning,
        {
          ...mondayMorning,
          class_section_id: 'section-2',
          start_time: '08:30',
          end_time: '09:30',
        },
      ]);
      throw new Error('expected intra-batch timetable conflict');
    } catch (error) {
      expect(error).toBeInstanceOf(ConflictException);
      expect((error as Error).message).toBe(
        'Timetable entries in this batch double-book a teacher, class or room',
      );
    }
    expect(prisma.timetable_entries.findMany).not.toHaveBeenCalled();
  });
});
