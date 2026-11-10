import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { Request } from 'express';
import { ClinicVisitsController } from './clinic-visits.controller';
import { ClinicVisitsService } from './clinic-visits.service';
import { AuditService } from '../audit/audit.service';
import { learnerAuditRef } from './clinic-visits-controller.helper';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { VisitStatus } from './dto/create-clinic-visit.dto';
import {
  ClinicVisitPaginationQueryDto,
  ListClinicVisitsQueryDto,
} from './dto/list-clinic-visits-query.dto';

const req = (over: Record<string, unknown> = {}) =>
  ({
    user: { tenant_id: 'tenant-1', sub: 'user-1' },
    organizationScope: {
      tenantWide: false,
      organizationIds: ['school-1'],
    },
    ...over,
  }) as unknown as Request;
const SCHOOL_SCOPE = {
  tenantWide: false,
  organizationIds: ['school-1'],
};

const CONTROLLER_INTENT = '5f0c2a10-0000-4000-8000-0000000000a1';

describe('ClinicVisitsController', () => {
  let controller: ClinicVisitsController;
  let service: jest.Mocked<ClinicVisitsService>;
  let audit: { log: jest.Mock; logAwait: jest.Mock };

  beforeEach(async () => {
    service = {
      create: jest.fn().mockResolvedValue({ id: 'cv-1' }),
      findAll: jest.fn().mockResolvedValue({
        data: [],
        meta: { total: 0, page: 1, limit: 100, hasMore: false },
      }),
      findByStudent: jest.fn().mockResolvedValue({
        data: [],
        meta: { total: 0, page: 1, limit: 100, hasMore: false },
      }),
      update: jest.fn().mockResolvedValue({ id: 'cv-1' }),
      remove: jest.fn().mockResolvedValue({ success: true }),
      getStatistics: jest
        .fn()
        .mockResolvedValue({ totalVisits: 0, byComplaint: {}, referrals: 0 }),
    } as unknown as jest.Mocked<ClinicVisitsService>;
    audit = { log: jest.fn(), logAwait: jest.fn() }; // R70: READ audits awaited

    const module: TestingModule = await Test.createTestingModule({
      controllers: [ClinicVisitsController],
      providers: [
        { provide: ClinicVisitsService, useValue: service },
        { provide: AuditService, useValue: audit },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(ClinicVisitsController);
  });

  afterEach(() => jest.clearAllMocks());

  describe('create', () => {
    // R100: the caller id must reach the service too — it is the fallback for
    // attended_by, which clients treat as server-derived and never send. Passing
    // only the tenant is what left online clinic visits unattributed while the
    // offline replay derived the clinician correctly.
    it('passes the caller tenant AND id to the service', async () => {
      await controller.create({ student_id: 's', complaint: 'c' }, req());
      expect(service.create).toHaveBeenCalledWith(
        'tenant-1',
        { student_id: 's', complaint: 'c' },
        'user-1',
        SCHOOL_SCOPE,
      );
    });

    it('throws Forbidden when tenant context is missing', () => {
      // tenantOrThrow runs synchronously before the service promise is created.
      expect(() =>
        controller.create(
          { student_id: 's', complaint: 'c' },
          req({ user: { sub: 'u' } }),
        ),
      ).toThrow(ForbiddenException);
      expect(service.create).not.toHaveBeenCalled();
    });
  });

  describe('findAll', () => {
    it('forwards filters and writes a PII access-audit entry', async () => {
      const query = Object.assign(new ListClinicVisitsQueryDto(), {
        studentId: 'stu-1',
        startDate: '2026-06-01',
        endDate: '2026-06-30',
        attendedBy: 'nurse-1',
        page: 2,
        limit: 25,
      });
      const result = await controller.findAll(req(), query);
      expect(service.findAll).toHaveBeenCalledWith(
        'tenant-1',
        {
          studentId: 'stu-1',
          startDate: '2026-06-01',
          endDate: '2026-06-30',
          attendedBy: 'nurse-1',
          page: 2,
          limit: 25,
        },
        SCHOOL_SCOPE,
      );
      expect(result).toEqual({
        success: true,
        data: [],
        meta: { total: 0, page: 1, limit: 100, hasMore: false },
      });
      expect(audit.logAwait).toHaveBeenCalledWith(
        expect.objectContaining({
          tenantId: 'tenant-1',
          userId: 'user-1',
          action: 'READ',
          resourceType: 'ClinicVisit',
          changes: { scope: 'tenant-list' },
        }),
      );
    });

    it('rejects with 401 and audits nothing when sub is absent', async () => {
      const query = new ListClinicVisitsQueryDto();
      await expect(
        (async () =>
          controller.findAll(
            req({ user: { tenant_id: 'tenant-1' } }),
            query,
          ))(),
      ).rejects.toThrow(UnauthorizedException);
      [service, audit].forEach((m) =>
        Object.values(m).forEach((fn) => expect(fn).not.toHaveBeenCalled()),
      );
    });
  });

  describe('statistics', () => {
    it('delegates with the date range', async () => {
      await controller.statistics(req(), '2026-06-01', '2026-06-30');
      expect(service.getStatistics).toHaveBeenCalledWith(
        'tenant-1',
        '2026-06-01',
        '2026-06-30',
        SCHOOL_SCOPE,
      );
    });
  });

  describe('findByStudent', () => {
    it('audits the student-history read and delegates', async () => {
      const query = Object.assign(new ClinicVisitPaginationQueryDto(), {
        page: 3,
        limit: 10,
      });
      const result = await controller.findByStudent('stu-1', req(), query);
      expect(service.findByStudent).toHaveBeenCalledWith(
        'tenant-1',
        'stu-1',
        query,
        SCHOOL_SCOPE,
      );
      expect(result).toEqual({
        success: true,
        data: [],
        meta: { total: 0, page: 1, limit: 100, hasMore: false },
      });
      expect(audit.logAwait).toHaveBeenCalledWith(
        expect.objectContaining({
          resourceId: learnerAuditRef('stu-1'),
          changes: { scope: 'student-history' },
        }),
      );
    });
  });

  describe('update', () => {
    it('delegates to the service with tenant, id, scope and the actor', async () => {
      await controller.update(
        'cv-1',
        { intent_id: CONTROLLER_INTENT, status: VisitStatus.DISCHARGED },
        req(),
      );
      expect(service.update).toHaveBeenCalledWith(
        'tenant-1',
        'cv-1',
        { intent_id: CONTROLLER_INTENT, status: VisitStatus.DISCHARGED },
        SCHOOL_SCOPE,
        'user-1',
      );
    });
  });

  describe('remove', () => {
    it('delegates to the service with tenant, id, the delete intent, scope and the actor', async () => {
      const res = await controller.remove(
        'cv-1',
        { intent_id: CONTROLLER_INTENT },
        req(),
      );
      expect(service.remove).toHaveBeenCalledWith(
        'tenant-1',
        'cv-1',
        CONTROLLER_INTENT,
        SCHOOL_SCOPE,
        'user-1',
      );
      expect(res).toEqual({ success: true });
    });

    it('throws Forbidden without tenant context', () => {
      expect(() =>
        controller.remove(
          'cv-1',
          { intent_id: CONTROLLER_INTENT },
          req({ user: {} }),
        ),
      ).toThrow(ForbiddenException);
    });
  });
});
