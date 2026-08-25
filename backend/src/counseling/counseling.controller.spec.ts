import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException } from '@nestjs/common';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { CounselingController } from './counseling.controller';
import { CounselingSessionsService } from './counseling-sessions.service';
import { AuditService } from '../audit/audit.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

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

  beforeEach(async () => {
    service = {
      create: jest.fn().mockResolvedValue({ id: 's-1' }),
      findAll: jest.fn().mockResolvedValue([]),
      update: jest.fn().mockResolvedValue({ id: 's-1' }),
    } as unknown as jest.Mocked<CounselingSessionsService>;
    audit = { log: jest.fn() };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [CounselingController],
      providers: [
        { provide: CounselingSessionsService, useValue: service },
        { provide: AuditService, useValue: audit },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(CounselingController);
  });

  afterEach(() => jest.clearAllMocks());

  it('create delegates with the caller tenant + audits', async () => {
    await controller.create({ student_id: 'stu-1' }, req());
    expect(service.create).toHaveBeenCalledWith('t-1', SCHOOL_A, {
      student_id: 'stu-1',
    });
    expect(audit.log).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'CREATE',
        changes: { scope: 'create' },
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
    expect(service.findAll).toHaveBeenCalledWith('t-1', SCHOOL_A, {
      studentId: 'stu-1',
      counselorId: 'c-1',
      sessionType: 'academic',
      status: 'scheduled',
      startDate: '2026-06-01',
      endDate: '2026-06-30',
      limit: 25,
    });
    expect(audit.log).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'READ', changes: { scope: 'list' } }),
    );
  });

  it('findAll throws Forbidden without tenant context', () => {
    expect(() => controller.findAll(req({ user: {} }))).toThrow(
      ForbiddenException,
    );
  });

  it('update delegates + audits with the resource id', async () => {
    await controller.update('s-1', { notes: 'Updated W008' }, req());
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
