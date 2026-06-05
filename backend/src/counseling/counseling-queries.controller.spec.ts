import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException } from '@nestjs/common';
import { Request } from 'express';
import { CounselingQueriesController } from './counseling-queries.controller';
import { CounselingSessionsService } from './counseling-sessions.service';
import { AuditService } from '../audit/audit.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

const req = (over: Record<string, unknown> = {}) =>
  ({ user: { tenant_id: 't-1', sub: 'u-1' }, ...over }) as unknown as Request;

describe('CounselingQueriesController', () => {
  let controller: CounselingQueriesController;
  let service: jest.Mocked<CounselingSessionsService>;
  let audit: { log: jest.Mock };

  beforeEach(async () => {
    service = {
      getStatistics: jest.fn().mockResolvedValue({ totalSessions: 0 }),
      findByStudent: jest.fn().mockResolvedValue([]),
      upcomingForCounselor: jest.fn().mockResolvedValue([]),
    } as unknown as jest.Mocked<CounselingSessionsService>;
    audit = { log: jest.fn() };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [CounselingQueriesController],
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
    controller = module.get(CounselingQueriesController);
  });

  afterEach(() => jest.clearAllMocks());

  it('statistics delegates with the optional counselor filter', async () => {
    await controller.statistics(req(), 'c-1');
    expect(service.getStatistics).toHaveBeenCalledWith('t-1', 'c-1');
  });

  it('statistics throws Forbidden without tenant context', () => {
    expect(() => controller.statistics(req({ user: {} }))).toThrow(
      ForbiddenException,
    );
  });

  it('history delegates + audits the PII access', async () => {
    await controller.history('stu-1', req());
    expect(service.findByStudent).toHaveBeenCalledWith('t-1', 'stu-1');
    expect(audit.log).toHaveBeenCalledWith(
      expect.objectContaining({
        resourceId: 'stu-1',
        changes: { scope: 'student-history' },
      }),
    );
  });

  it('history throws Forbidden without tenant context', () => {
    expect(() => controller.history('stu-1', req({ user: {} }))).toThrow(
      ForbiddenException,
    );
  });

  it('upcoming delegates with tenant + counselor', async () => {
    await controller.upcoming('c-1', req());
    expect(service.upcomingForCounselor).toHaveBeenCalledWith('t-1', 'c-1');
  });

  it('upcoming throws Forbidden without tenant context', () => {
    expect(() => controller.upcoming('c-1', req({ user: {} }))).toThrow(
      ForbiddenException,
    );
  });
});
