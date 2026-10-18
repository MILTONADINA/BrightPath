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
        findMany: jest.fn().mockResolvedValue([]),
        count: jest.fn().mockResolvedValue(0),
        update: jest.fn().mockResolvedValue({ id: 'entry-1' }),
      },
      user_roles: {
        findMany: jest
          .fn()
          .mockResolvedValue([{ role: 'admin', organization_id: 'org-1' }]),
      },
      timetables: {
        findMany: jest
          .fn()
          .mockResolvedValue([{ id: 'tt-1', organization_id: 'org-1' }]),
      },
      class_sections: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'sec-1',
            classes: { organization_id: 'org-1' },
            programs: null,
          },
        ]),
      },
      subjects: {
        findMany: jest
          .fn()
          .mockResolvedValue([
            { id: 'sub-1', departments: { organization_id: 'org-1' } },
          ]),
      },
      staff: {
        findMany: jest
          .fn()
          .mockResolvedValue([{ id: 'teach-1', organization_id: 'org-1' }]),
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
    prisma.timetable_entries.findMany.mockResolvedValue([
      {
        timetable_id: 'tt-1',
        class_section_id: 'sec-1',
        teacher_id: 'teach-1',
        day_of_week: 'monday',
        period_number: 3,
        start_time: new Date('1970-01-01T10:00:00Z'),
        end_time: new Date('1970-01-01T11:00:00Z'),
        room: null,
      },
    ]);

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
    // the entry's own id excluded by the set-based candidate query.
    expect(prisma.timetable_entries.findMany).toHaveBeenCalledWith({
      where: {
        tenant_id: 't-1',
        id: { not: 'entry-1' },
        OR: [{ timetable_id: 'tt-1', day_of_week: 'monday' }],
        AND: [
          {
            OR: [{ class_section_id: 'sec-1' }, { teacher_id: 'teach-1' }],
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
    expect(prisma.timetable_entries.update).toHaveBeenCalled();
  });

  it('checks conflicts against MERGED values (patched day, committed times)', async () => {
    prisma.timetable_entries.findMany.mockResolvedValue([
      {
        timetable_id: 'tt-1',
        class_section_id: 'sec-2',
        teacher_id: 'teach-1',
        day_of_week: 'tuesday',
        period_number: 3,
        start_time: new Date('1970-01-01T09:30:00Z'),
        end_time: new Date('1970-01-01T10:30:00Z'),
        room: null,
      },
    ]);

    await expect(
      service.updateEntry('entry-1', 't-1', { day_of_week: 'tuesday' }),
    ).rejects.toThrow(ConflictException);
    const where = prisma.timetable_entries.findMany.mock.calls[0][0].where;
    expect(where.OR).toEqual([
      {
        timetable_id: 'tt-1',
        day_of_week: 'tuesday',
      },
    ]); // patch value wins
    expect(where.AND[0].OR).toEqual([
      { class_section_id: 'sec-1' },
      { teacher_id: 'teach-1' },
    ]);
  });

  it('proceeds with the update when no candidate conflicts', async () => {
    await expect(
      service.updateEntry('entry-1', 't-1', {
        start_time: '11:00',
        end_time: '12:00',
      }),
    ).resolves.toEqual({ id: 'entry-1' });
    expect(prisma.timetable_entries.findMany).toHaveBeenCalledTimes(1);
    expect(prisma.timetable_entries.count).not.toHaveBeenCalled();
    expect(prisma.timetable_entries.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'entry-1', tenant_id: 't-1' },
      }),
    );
  });
});
