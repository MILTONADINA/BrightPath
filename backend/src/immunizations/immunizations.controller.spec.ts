import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException, UnauthorizedException } from '@nestjs/common';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { ImmunizationsController } from './immunizations.controller';
import { ImmunizationsService } from './immunizations.service';
import { AuditService } from '../audit/audit.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

const ORGANIZATION_SCOPE = { tenantWide: false, organizationIds: ['school-a'] };
const req = (over: Record<string, unknown> = {}) =>
  ({
    user: { tenant_id: 'tenant-1', sub: 'user-1' },
    organizationScope: ORGANIZATION_SCOPE,
    ...over,
  }) as unknown as RoleScopedRequest;

describe('ImmunizationsController', () => {
  let controller: ImmunizationsController;
  let service: jest.Mocked<ImmunizationsService>;
  let audit: { log: jest.Mock };

  beforeEach(async () => {
    service = {
      create: jest.fn().mockResolvedValue({ id: 'im-1' }),
      findByStudent: jest.fn().mockResolvedValue([]),
      verify: jest.fn().mockResolvedValue({ id: 'im-1', verified: true }),
      upcoming: jest.fn().mockResolvedValue([]),
      coverage: jest.fn().mockResolvedValue({}),
    } as unknown as jest.Mocked<ImmunizationsService>;
    audit = { log: jest.fn(), logAwait: jest.fn() }; // R70: READ audits awaited

    const module: TestingModule = await Test.createTestingModule({
      controllers: [ImmunizationsController],
      providers: [
        { provide: ImmunizationsService, useValue: service },
        { provide: AuditService, useValue: audit },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(ImmunizationsController);
  });

  afterEach(() => jest.clearAllMocks());

  it('create passes the caller tenant', async () => {
    await controller.create(
      {
        student_id: 's',
        vaccine_name: 'MMR',
        administration_date: '2026-06-04',
      },
      req(),
    );
    expect(service.create).toHaveBeenCalledWith(
      'tenant-1',
      expect.objectContaining({ vaccine_name: 'MMR' }),
      ORGANIZATION_SCOPE,
    );
  });

  it('create throws Forbidden without tenant context', () => {
    expect(() =>
      controller.create(
        {
          student_id: 's',
          vaccine_name: 'MMR',
          administration_date: '2026-06-04',
        },
        req({ user: {} }),
      ),
    ).toThrow(ForbiddenException);
  });

  describe('upcoming', () => {
    it('uses the provided daysAhead and audits', async () => {
      await controller.upcoming(req(), 14);
      expect(service.upcoming).toHaveBeenCalledWith(
        'tenant-1',
        14,
        undefined,
        undefined,
        ORGANIZATION_SCOPE,
      );
      expect(audit.logAwait).toHaveBeenCalledWith(
        expect.objectContaining({ changes: { scope: 'upcoming' } }),
      );
    });

    it('defaults daysAhead to 30 when absent', async () => {
      await controller.upcoming(req());
      expect(service.upcoming).toHaveBeenCalledWith(
        'tenant-1',
        30,
        undefined,
        undefined,
        ORGANIZATION_SCOPE,
      );
    });

    it('rejects with 401 and audits nothing when sub is absent', async () => {
      await expect(
        (async () =>
          controller.upcoming(req({ user: { tenant_id: 'tenant-1' } })))(),
      ).rejects.toThrow(UnauthorizedException);
      [service, audit].forEach((m) =>
        Object.values(m).forEach((fn) => expect(fn).not.toHaveBeenCalled()),
      );
    });

    it('forwards pagination controls', async () => {
      await controller.upcoming(req(), 14, 75, 'due-cursor');
      expect(service.upcoming).toHaveBeenCalledWith(
        'tenant-1',
        14,
        75,
        'due-cursor',
        ORGANIZATION_SCOPE,
      );
    });
  });

  describe('coverage', () => {
    it('parses a comma-separated vaccines list', async () => {
      await controller.coverage(req(), 'MMR, BCG ,');
      expect(service.coverage).toHaveBeenCalledWith(
        'tenant-1',
        ['MMR', 'BCG'],
        ORGANIZATION_SCOPE,
      );
    });

    it('passes undefined when no vaccines filter', async () => {
      await controller.coverage(req());
      expect(service.coverage).toHaveBeenCalledWith(
        'tenant-1',
        undefined,
        ORGANIZATION_SCOPE,
      );
    });
  });

  it('findByStudent audits and delegates', async () => {
    await controller.findByStudent('stu-1', req());
    expect(service.findByStudent).toHaveBeenCalledWith(
      'tenant-1',
      'stu-1',
      undefined,
      undefined,
      ORGANIZATION_SCOPE,
    );
    expect(audit.logAwait).toHaveBeenCalledWith(
      expect.objectContaining({
        resourceId: 'stu-1',
        changes: { scope: 'student-history' },
      }),
    );
  });

  it('findByStudent forwards pagination controls', async () => {
    await controller.findByStudent('stu-1', req(), 50, 'history-cursor');
    expect(service.findByStudent).toHaveBeenCalledWith(
      'tenant-1',
      'stu-1',
      50,
      'history-cursor',
      ORGANIZATION_SCOPE,
    );
  });

  it('verify delegates with tenant + id', async () => {
    const res = await controller.verify('im-1', req());
    expect(service.verify).toHaveBeenCalledWith(
      'tenant-1',
      'im-1',
      ORGANIZATION_SCOPE,
    );
    expect(res).toEqual({ id: 'im-1', verified: true });
  });

  it('verify throws Forbidden without tenant context', () => {
    expect(() => controller.verify('im-1', req({ user: {} }))).toThrow(
      ForbiddenException,
    );
  });
});
