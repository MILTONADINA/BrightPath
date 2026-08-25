import { Test } from '@nestjs/testing';
import { TimetableService } from './timetable.service';
import { TimetableEntriesService } from './timetable-entries.service';
import { TimetableSchedulesService } from './timetable-schedules.service';
import { TimetableStatsService } from './timetable-stats.service';
import { TimetableActivationService } from './timetable-activation.service';
import { PrismaService } from '../prisma/prisma.service';

/**
 * INV-CONTRACT-008 — GET /timetables/:id nests `timetable_entries.subjects`.
 * `subjects: true` projects EVERY scalar the desired model declares, including
 * `department_id`, which exists only in the still-queued
 * 20260817021000_w008_hod_authority_and_scoping migration. In production that
 * read is `42703 undefined column` → Prisma P2022, and timetable viewing —
 * the native app's daily-reference workflow — 500s for every user.
 *
 * Gate [43] cannot see this: it resolves columns only for the delegate named
 * in the query, never the scalars an INCLUDED relation drags in.
 */
describe('TimetableService.findById — applied-schema projection', () => {
  const findFirst = jest.fn().mockResolvedValue({ id: 'tt-1' });
  let service: TimetableService;

  beforeEach(async () => {
    findFirst.mockClear();
    const stub = {};
    const module = await Test.createTestingModule({
      providers: [
        TimetableService,
        {
          provide: PrismaService,
          useValue: {
            timetables: { findFirst },
            user_roles: {
              findMany: jest
                .fn()
                .mockResolvedValue([{ role: 'admin', organization_id: null }]),
            },
          },
        },
        { provide: TimetableEntriesService, useValue: stub },
        { provide: TimetableSchedulesService, useValue: stub },
        { provide: TimetableStatsService, useValue: stub },
        { provide: TimetableActivationService, useValue: stub },
      ],
    }).compile();
    service = module.get(TimetableService);
  });

  it('REGRESSION: never projects subjects.department_id', async () => {
    await service.findById('tt-1', 'tenant-1');

    const args = findFirst.mock.calls[0][0] as {
      where: Record<string, unknown>;
      include: {
        timetable_entries: {
          include: { subjects: { select?: Record<string, boolean> } | true };
        };
      };
    };
    expect(args.where).toEqual({ id: 'tt-1', tenant_id: 'tenant-1' });

    const subjects = args.include.timetable_entries.include.subjects;
    // A bare `true` is the defect: it means "every desired scalar".
    expect(subjects).not.toBe(true);
    expect(subjects).toHaveProperty('select');
    const select = (subjects as { select: Record<string, boolean> }).select;
    expect(select.department_id).toBeUndefined();
    expect(select.id).toBe(true);
    expect(select.name).toBe(true);
    expect(select.code).toBe(true);
  });
});
