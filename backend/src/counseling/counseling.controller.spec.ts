import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException } from '@nestjs/common';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { CounselingController } from './counseling.controller';
import { CounselingSessionsService } from './counseling-sessions.service';
import { AuditService } from '../audit/audit.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { CounselingCapabilityGuard } from './counseling-capability.guard';
import { CounselingLegacyAccessService } from './counseling-legacy-access.service';

const SCHOOL_A = { tenantWide: false, organizationIds: ['school-a'] };
const req = (over: Record<string, unknown> = {}) =>
  ({
    user: { tenant_id: 't-1', sub: 'u-1' },
    organizationScope: SCHOOL_A,
    ...over,
  }) as unknown as RoleScopedRequest;

describe('CounselingController', () => {
  let controller: CounselingController;
  let service: jest.Mocked<CounselingSessionsService>;
  let audit: { log: jest.Mock };
  let access: {
    ownCounselor: jest.Mock;
    requireOwnSession: jest.Mock;
    requireWelfareInScope: jest.Mock;
  };

  beforeEach(async () => {
    service = {
      create: jest.fn().mockResolvedValue({ id: 's-1' }),
      findAll: jest.fn().mockResolvedValue([]),
      update: jest.fn().mockResolvedValue({ id: 's-1' }),
    } as unknown as jest.Mocked<CounselingSessionsService>;
    access = {
      ownCounselor: jest.fn().mockResolvedValue('staff-1'),
      requireOwnSession: jest.fn().mockResolvedValue(undefined),
      requireWelfareInScope: jest.fn().mockResolvedValue(undefined),
    };
    audit = { log: jest.fn() };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [CounselingController],
      providers: [
        { provide: CounselingSessionsService, useValue: service },
        { provide: AuditService, useValue: audit },
        { provide: CounselingLegacyAccessService, useValue: access },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(CounselingCapabilityGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(CounselingController);
  });

  afterEach(() => jest.clearAllMocks());

  it('create delegates with the caller tenant + audits', async () => {
    await controller.create({ student_id: 'stu-1' }, req());
    expect(access.ownCounselor).toHaveBeenCalledWith('t-1', 'u-1', undefined);
    expect(service.create).toHaveBeenCalledWith('t-1', SCHOOL_A, {
      student_id: 'stu-1',
      counselor_id: 'staff-1',
    });
    expect(audit.log).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'CREATE',
        changes: {
          scope: 'create',
          category: 'session',
          purpose: 'counseling.session.write',
        },
      }),
    );
  });

  it('create throws Forbidden without tenant context', () => {
    expect(() =>
      controller.create({ student_id: 'stu-1' }, req({ user: {} })),
    ).toThrow(ForbiddenException);
  });

  it('findAll forwards every filter and audits the read', async () => {
    await controller.findAll(req(), {
      studentId: 'stu-1',
      counselorId: 'c-1',
      sessionType: 'academic',
      status: 'scheduled',
      startDate: '2026-06-01',
      endDate: '2026-06-30',
      limit: 25,
    });
    expect(access.ownCounselor).toHaveBeenCalledWith('t-1', 'u-1', 'c-1');
    expect(service.findAll).toHaveBeenCalledWith('t-1', SCHOOL_A, {
      studentId: 'stu-1',
      counselorId: 'staff-1',
      sessionType: 'academic',
      status: 'scheduled',
      startDate: '2026-06-01',
      endDate: '2026-06-30',
      limit: 25,
    });
    expect(audit.log).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'READ',
        changes: {
          scope: 'list',
          category: 'session',
          purpose: 'counseling.session.read',
        },
      }),
    );
  });

  it('findAll throws Forbidden without tenant context', () => {
    expect(() => controller.findAll(req({ user: {} }))).toThrow(
      ForbiddenException,
    );
  });

  it('update delegates + audits with the resource id', async () => {
    await controller.update('s-1', { notes: 'Updated W008' }, req());
    expect(access.requireOwnSession).toHaveBeenCalledWith(
      't-1',
      SCHOOL_A,
      'u-1',
      's-1',
    );
    expect(service.update).toHaveBeenCalledWith('t-1', 's-1', {
      notes: 'Updated W008',
    });
    expect(audit.log).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'UPDATE', resourceId: 's-1' }),
    );
  });

  it('update throws Forbidden without tenant context', () => {
    expect(() => controller.update('s-1', {}, req({ user: {} }))).toThrow(
      ForbiddenException,
    );
  });
});
