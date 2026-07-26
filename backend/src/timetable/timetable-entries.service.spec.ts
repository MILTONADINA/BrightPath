import { Test, TestingModule } from '@nestjs/testing';
import { ConflictException } from '@nestjs/common';
import { TimetableEntriesService } from './timetable-entries.service';
import { PrismaService } from '../prisma/prisma.service';

// LOW fix: PATCH /timetable/entries/:id never ran the double-booking guard that
// createEntry and bulkCreateEntries both enforce (R63) — an update could
// re-point an entry onto a slot that double-books a teacher/class/room. The
// update path now runs the same conflict semantics over the MERGED row via
// assertNoConflictsForUpdate, excluding the entry's own committed row so a
// no-op save never 409s against itself.
describe('TimetableEntriesService — updateEntry conflict guard', () => {
  let service: TimetableEntriesService;
  let prisma: any;

  const existing = {
    id: 'entry-1',
    tenant_id: 't-1',
    timetable_id: 'tt-1',
    class_section_id: 'sec-1',
    subject_id: 'sub-1',
    teacher_id: 'teach-1',
    day_of_week: 'monday',
    period_number: 2,
    start_time: new Date('1970-01-01T09:00:00Z'),
    end_time: new Date('1970-01-01T10:00:00Z'),
    room: null,
  };

  beforeEach(async () => {
    prisma = {
      timetable_entries: {
        findFirst: jest.fn().mockResolvedValue(existing),
        count: jest.fn().mockResolvedValue(0),
        update: jest.fn().mockResolvedValue({ id: 'entry-1' }),
      },
      $queryRaw: jest.fn().mockResolvedValue([]),
    };
    prisma.$transaction = jest.fn((callback: any) => callback(prisma));
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TimetableEntriesService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(TimetableEntriesService);
  });

  it('409s when the moved slot double-books another committed entry', async () => {
    prisma.timetable_entries.count.mockResolvedValue(1); // conflicting row

    await expect(
      service.updateEntry('entry-1', 't-1', {
        start_time: '09:30',
        end_time: '10:30',
      }),
    ).rejects.toThrow(ConflictException);
    expect(prisma.timetable_entries.update).not.toHaveBeenCalled();
  });

  it('excludes the entry OWN row so a no-op save does not self-conflict', async () => {
    await expect(
      service.updateEntry('entry-1', 't-1', { notes: 'room note' }),
    ).resolves.toEqual({ id: 'entry-1' });

    // The guard ran, tenant-scoped, over the merged (== committed) row, with
    // the entry's own id excluded from the committed-conflict count.
    expect(prisma.timetable_entries.count).toHaveBeenCalledWith({
      where: expect.objectContaining({
        tenant_id: 't-1',
        id: { not: 'entry-1' },
        timetable_id: 'tt-1',
        day_of_week: 'monday',
      }),
    });
    expect(prisma.timetable_entries.update).toHaveBeenCalled();
  });

  it('checks conflicts against MERGED values (patched day, committed times)', async () => {
    prisma.timetable_entries.count.mockResolvedValue(1);

    await expect(
      service.updateEntry('entry-1', 't-1', { day_of_week: 'tuesday' }),
    ).rejects.toThrow(ConflictException);
    const where = prisma.timetable_entries.count.mock.calls[0][0].where;
    expect(where.day_of_week).toBe('tuesday'); // patch value wins
    // committed @db.Time Dates are used directly for the overlap window
    expect(where.OR[0]).toEqual({
      start_time: { lt: existing.end_time },
      end_time: { gt: existing.start_time },
    });
    // same-resource predicate: section always, teacher when assigned
    expect(where.AND[0].OR).toEqual([
      { class_section_id: 'sec-1' },
      { teacher_id: 'teach-1' },
    ]);
  });

  it('proceeds with the update when no conflict exists (count 0)', async () => {
    await expect(
      service.updateEntry('entry-1', 't-1', {
        start_time: '11:00',
        end_time: '12:00',
      }),
    ).resolves.toEqual({ id: 'entry-1' });
    expect(prisma.timetable_entries.count).toHaveBeenCalledTimes(1);
    expect(prisma.timetable_entries.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'entry-1', tenant_id: 't-1' },
      }),
    );
  });
});
