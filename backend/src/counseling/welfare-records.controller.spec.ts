import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException } from '@nestjs/common';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { WelfareRecordsController } from './welfare-records.controller';
import { WelfareRecordsService } from './welfare-records.service';
import { AuditService } from '../audit/audit.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { CounselingCapabilityGuard } from './counseling-capability.guard';
import { CounselingLegacyAccessService } from './counseling-legacy-access.service';
import {
  WelfareCategory,
  WelfareSeverity,
  WelfareStatus,
} from './dto/create-welfare-record.dto';

const SCHOOL_A = { tenantWide: false, organizationIds: ['school-a'] };
const req = (over: Record<string, unknown> = {}) =>
  ({
    user: { tenant_id: 't-1', sub: 'u-1' },
    organizationScope: SCHOOL_A,
    ...over,
  }) as unknown as RoleScopedRequest;

describe('WelfareRecordsController', () => {
  let controller: WelfareRecordsController;
  let service: jest.Mocked<WelfareRecordsService>;
  let audit: { log: jest.Mock };
  let access: {
    ownCounselor: jest.Mock;
    requireOwnSession: jest.Mock;
    requireWelfareInScope: jest.Mock;
  };

  beforeEach(async () => {
    service = {
      findAll: jest.fn().mockResolvedValue([]),
      create: jest.fn().mockResolvedValue({ id: 'w-1' }),
      updateStatus: jest.fn().mockResolvedValue({ id: 'w-1' }),
    } as unknown as jest.Mocked<WelfareRecordsService>;
    access = {
      ownCounselor: jest.fn().mockResolvedValue('staff-1'),
      requireOwnSession: jest.fn().mockResolvedValue(undefined),
      requireWelfareInScope: jest.fn().mockResolvedValue(undefined),
    };
    audit = { log: jest.fn() };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [WelfareRecordsController],
      providers: [
        { provide: WelfareRecordsService, useValue: service },
        { provide: AuditService, useValue: audit },
        { provide: CounselingLegacyAccessService, useValue: access },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(CounselingCapabilityGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(WelfareRecordsController);
  });

  afterEach(() => jest.clearAllMocks());

  it('findAll delegates with optional studentId + audits', async () => {
    const query = { studentId: 'stu-1', limit: 25 };
    await controller.findAll(req(), query);
    expect(service.findAll).toHaveBeenCalledWith('t-1', SCHOOL_A, query);
    expect(audit.log).toHaveBeenCalledWith(
      expect.objectContaining({
        resourceType: 'WelfareRecord',
        changes: {
          scope: 'list',
          category: 'welfare',
          purpose: 'counseling.welfare.read',
        },
      }),
    );
  });

  it('create delegates + audits', async () => {
    const dto = {
      student_id: 'stu-1',
      category: WelfareCategory.MENTAL_HEALTH,
      severity: WelfareSeverity.LOW,
    };
    await controller.create(dto, req());
    expect(service.create).toHaveBeenCalledWith('t-1', SCHOOL_A, dto);
    expect(audit.log).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'CREATE',
        changes: {
          scope: 'create',
          category: 'welfare',
          purpose: 'counseling.welfare.write',
        },
      }),
    );
  });

  it('updateStatus delegates + audits with the id', async () => {
    await controller.updateStatus(
      'w-1',
      { status: WelfareStatus.RESOLVED },
      req(),
    );
    expect(service.updateStatus).toHaveBeenCalledWith('t-1', 'w-1', {
      status: WelfareStatus.RESOLVED,
    });
    expect(audit.log).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'UPDATE',
        resourceId: 'w-1',
        changes: {
          scope: 'status',
          category: 'welfare',
          purpose: 'counseling.welfare.write',
        },
      }),
    );
  });

  it('throws Forbidden without tenant context', () => {
    expect(() => controller.findAll(req({ user: {} }))).toThrow(
      ForbiddenException,
    );
    expect(() =>
      controller.create(
        {
          student_id: 'stu-1',
          category: WelfareCategory.OTHER,
          severity: WelfareSeverity.LOW,
        },
        req({ user: {} }),
      ),
    ).toThrow(ForbiddenException);
    expect(() =>
      controller.updateStatus(
        'w-1',
        { status: WelfareStatus.OPEN },
        req({ user: {} }),
      ),
    ).toThrow(ForbiddenException);
  });
});
