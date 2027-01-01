import { BadRequestException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { AcademicYearsService } from './academic-years.service';
import { createTermSafely } from './academic-term-write.helper';
import { ResearchProjectsService } from './research-projects.service';
import { PrismaService } from '../prisma/prisma.service';
import { academicCalendarDay } from './academic-calendar-day.helper';

/*
 * INV-TIME-008: a @db.Date column stores the calendar day the client wrote.
 * Moved from academic-convergence-records.repro.spec.ts; assertions unchanged.
 */

const TENANT = 'tenant-1';

describe('date-only columns receive a calendar date (INV-TIME-008)', () => {
  it('research proposal_date keeps the calendar day the client wrote', async () => {
    // "2026-03-01T00:30:00+02:00" is 2026-02-28T22:30Z. The Date passed for the
    // @db.Date column carries the previous UTC day.
    const prisma = {
      profiles: {
        findUnique: jest.fn().mockResolvedValue({ tenant_id: TENANT }),
      },
      user_roles: {
        findMany: jest
          .fn()
          .mockResolvedValue([{ role: 'admin', organization_id: null }]),
      },
      staff: {
        findFirst: jest
          .fn()
          .mockResolvedValue({ id: 'staff-1', user_id: 'another-user' }),
      },
      student_program_enrollments: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'enr-1',
          students: { organization_id: 'org-1' },
          programs: { organization_id: 'org-1' },
        }),
      },
      academic_programs: {
        findFirst: jest.fn().mockResolvedValue({ id: 'academic-1' }),
      },
      research_projects: {
        create: jest.fn().mockResolvedValue({ id: 'rp-1' }),
      },
    };
    const module = await Test.createTestingModule({
      providers: [
        ResearchProjectsService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    await module.get(ResearchProjectsService).create('u1', {
      title: 'Thesis',
      research_type: 'thesis',
      academic_program_id: 'academic-1',
      student_program_enrollment_id: 'enr-1',
      supervisor_id: 'sup-1',
      proposal_date: '2026-03-01T00:30:00+02:00',
    } as never);
    const stored = prisma.research_projects.create.mock.calls[0][0].data
      .proposal_date as Date;
    expect(stored.toISOString().slice(0, 10)).toBe('2026-03-01');
  });

  it('research submission_date on update keeps the calendar day the client wrote', async () => {
    const prisma = {
      profiles: {
        findUnique: jest.fn().mockResolvedValue({ tenant_id: TENANT }),
      },
      user_roles: {
        findMany: jest
          .fn()
          .mockResolvedValue([{ role: 'admin', organization_id: null }]),
      },
      research_projects: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'rp-1',
          student_program_enrollment_id: 'enr-1',
          student_program_enrollments: {
            programs: { organization_id: 'org-1' },
          },
        }),
        update: jest.fn().mockResolvedValue({ id: 'rp-1' }),
      },
    };
    const module = await Test.createTestingModule({
      providers: [
        ResearchProjectsService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    await module.get(ResearchProjectsService).update('rp-1', 'u1', {
      submission_date: '2026-06-01T00:30:00+02:00',
    } as never);
    const stored = prisma.research_projects.update.mock.calls[0][0].data
      .submission_date as Date;
    expect(stored.toISOString().slice(0, 10)).toBe('2026-06-01');
  });

  it('academic year start_date written to @db.Date is a calendar date', async () => {
    const prisma: Record<string, unknown> = {
      academic_years: { create: jest.fn().mockResolvedValue({ id: 'ay-1' }) },
    };
    const service = new AcademicYearsService(prisma as never);
    await service.create({
      tenant_id: TENANT,
      name: '2026',
      start_date: '2026-09-01T00:00:00+02:00',
      end_date: '2026-12-01',
    } as never);
    const data = (prisma.academic_years as { create: jest.Mock }).create.mock
      .calls[0][0].data as { start_date: unknown; end_date: unknown };
    // Prisma rejects a date-only string for DateTime ("Expected ISO-8601
    // DateTime"): the write value is the written day at UTC midnight.
    expect(data.start_date).toEqual(new Date('2026-09-01T00:00:00.000Z'));
    expect(data.end_date).toEqual(new Date('2026-12-01T00:00:00.000Z'));
  });

  it('term start_date written to @db.Date is a calendar date', async () => {
    const tx: Record<string, unknown> = {
      academic_years: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'ay-1',
          tenant_id: TENANT,
          start_date: new Date('2026-01-01'),
          end_date: new Date('2026-12-31'),
        }),
      },
      terms: {
        findFirst: jest.fn().mockResolvedValue(null),
        findMany: jest.fn().mockResolvedValue([]),
        count: jest.fn().mockResolvedValue(0),
        create: jest.fn().mockResolvedValue({ id: 't-1' }),
      },
      $queryRaw: jest.fn().mockResolvedValue([{ id: 'ay-1' }]),
      $executeRaw: jest.fn().mockResolvedValue(1),
    };
    tx.$transaction = jest.fn(async (fn: (c: unknown) => unknown) => fn(tx));
    await createTermSafely(
      tx as never,
      {
        tenant_id: TENANT,
        academic_year_id: 'ay-1',
        name: 'Term 1',
        start_date: '2026-10-01T00:00:00+02:00',
        end_date: '2026-12-01',
      } as never,
    );
    const data = (tx.terms as { create: jest.Mock }).create.mock.calls[0][0]
      .data as { start_date: unknown; end_date: unknown };
    expect(data.start_date).toEqual(new Date('2026-10-01T00:00:00.000Z'));
    expect(data.end_date).toEqual(new Date('2026-12-01T00:00:00.000Z'));
  });

  it('academic year update writes each bound as a UTC-midnight Date', async () => {
    const prisma: Record<string, unknown> = {
      academic_years: {
        findFirst: jest.fn().mockResolvedValue({ id: 'ay-1' }),
        update: jest.fn().mockResolvedValue({ id: 'ay-1' }),
      },
    };
    const service = new AcademicYearsService(prisma as never);
    const update = jest
      .spyOn(
        jest.requireActual('./academic-year-write.helper'),
        'updateAcademicYearSafely',
      )
      .mockResolvedValue({ id: 'ay-1' } as never);
    await service.update('ay-1', TENANT, {
      start_date: '2026-09-01T00:30:00+02:00',
      end_date: '2026-12-01',
    } as never);
    const data = update.mock.calls[0][3] as {
      start_date: unknown;
      end_date: unknown;
    };
    expect(data.start_date).toEqual(new Date('2026-09-01T00:00:00.000Z'));
    expect(data.end_date).toEqual(new Date('2026-12-01T00:00:00.000Z'));
    update.mockRestore();
  });
});

describe('calendar-day authority (INV-TIME-008 positive and negative controls)', () => {
  it('an offset datetime keeps its written day in either offset direction', () => {
    expect(academicCalendarDay('2026-03-01T00:30:00+02:00', 'd')).toBe(
      '2026-03-01',
    );
    expect(academicCalendarDay('2026-03-01T23:30:00-05:00', 'd')).toBe(
      '2026-03-01',
    );
    expect(academicCalendarDay('2026-03-01', 'd')).toBe('2026-03-01');
    // Basic ISO form, admitted by IsDateString: must not become a denial.
    expect(academicCalendarDay('20260301T003000+02:00', 'd')).toBe(
      '2026-03-01',
    );
  });

  it('a non-existent Gregorian day is rejected rather than normalised', () => {
    expect(() => academicCalendarDay('2026-02-30', 'start_date')).toThrow(
      BadRequestException,
    );
  });

  it('an academic year with a reversed window is still rejected', async () => {
    const prisma: Record<string, unknown> = {
      academic_years: { create: jest.fn() },
    };
    const service = new AcademicYearsService(prisma as never);
    expect(() =>
      service.create({
        tenant_id: TENANT,
        name: '2026',
        start_date: '2026-12-01T00:00:00+02:00',
        end_date: '2026-09-01',
      } as never),
    ).toThrow(BadRequestException);
    expect(
      (prisma.academic_years as { create: jest.Mock }).create,
    ).not.toHaveBeenCalled();
  });
});
