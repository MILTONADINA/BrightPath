import { Test, TestingModule } from '@nestjs/testing';
import { UnauthorizedException } from '@nestjs/common';
import { CalendarToolsController } from './calendar-tools.controller';
import { CalendarService } from './calendar.service';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

describe('CalendarToolsController', () => {
  let controller: CalendarToolsController;
  let calendar: Record<string, jest.Mock>;
  let prisma: any;
  const request = {
    user: { sub: 'u1' },
    organizationScope: { tenantWide: false, organizationIds: ['school-1'] },
  };

  beforeEach(async () => {
    calendar = {
      getEvents: jest.fn(),
      exportToICal: jest.fn(),
      createAcademicYearCalendar: jest.fn(),
      checkConflicts: jest.fn(),
    };
    prisma = { profiles: { findUnique: jest.fn() } };
    const module: TestingModule = await Test.createTestingModule({
      controllers: [CalendarToolsController],
      providers: [
        { provide: CalendarService, useValue: calendar },
        { provide: PrismaService, useValue: prisma },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(CalendarToolsController);
  });

  describe('getTenantId (private, exercised via exportToICal)', () => {
    const res = () =>
      ({
        setHeader: jest.fn(),
        send: jest.fn(),
      }) as any;

    it('throws UnauthorizedException when profile not found', async () => {
      prisma.profiles.findUnique.mockResolvedValue(null);
      await expect(
        controller.exportToICal(
          { id: 'u1' },
          { startDate: '2026-01-01', endDate: '2026-12-31' } as any,
          res(),
        ),
      ).rejects.toThrow(UnauthorizedException);
    });

    it('throws UnauthorizedException when profile has no tenant_id', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: null });
      await expect(
        controller.exportToICal(
          { id: 'u1' },
          { startDate: '2026-01-01', endDate: '2026-12-31' } as any,
          res(),
        ),
      ).rejects.toThrow(UnauthorizedException);
    });
  });

  describe('exportToICal', () => {
    it('returns iCal file with correct headers when authenticated', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 'tenant-1' });
      calendar.getEvents.mockResolvedValue([{ id: 'e1' }]);
      calendar.exportToICal.mockResolvedValue('BEGIN:VCALENDAR...END');
      const r: any = { setHeader: jest.fn(), send: jest.fn() };
      await controller.exportToICal(
        request as any,
        { startDate: '2026-01-01', endDate: '2026-12-31' } as any,
        r,
      );
      expect(r.setHeader).toHaveBeenCalledWith('Content-Type', 'text/calendar');
      expect(r.setHeader).toHaveBeenCalledWith(
        'Content-Disposition',
        expect.stringMatching(
          /^attachment; filename="calendar-\d+\.ics"; filename\*=UTF-8''calendar-\d+\.ics$/,
        ),
      );
      expect(r.send).toHaveBeenCalledWith('BEGIN:VCALENDAR...END');
    });
  });

  describe('createAcademicYearCalendar', () => {
    it('forwards parsed dates and terms to the service', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 'tenant-1' });
      calendar.createAcademicYearCalendar.mockResolvedValue({ id: 'ay-1' });
      const result = await controller.createAcademicYearCalendar(
        {
          name: '2026',
          startDate: '2026-01-01',
          endDate: '2026-12-31',
          terms: [
            { name: 'Term 1', startDate: '2026-01-15', endDate: '2026-04-30' },
          ],
        } as any,
        request as any,
      );
      expect(result).toEqual({ id: 'ay-1' });
      const call = calendar.createAcademicYearCalendar.mock.calls[0];
      expect(call[0]).toBe('tenant-1');
      expect(call[1].terms[0].startDate).toBeInstanceOf(Date);
      expect(call[2]).toBe('u1');
    });

    it('handles missing terms array', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 'tenant-1' });
      calendar.createAcademicYearCalendar.mockResolvedValue({ id: 'ay-2' });
      await controller.createAcademicYearCalendar(
        {
          name: '2026',
          startDate: '2026-01-01',
          endDate: '2026-12-31',
        } as any,
        request as any,
      );
      const call = calendar.createAcademicYearCalendar.mock.calls[0];
      expect(call[1].terms).toEqual([]);
    });
  });
});
