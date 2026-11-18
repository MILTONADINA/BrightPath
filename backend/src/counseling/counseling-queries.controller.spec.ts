import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException } from '@nestjs/common';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { CounselingQueriesController } from './counseling-queries.controller';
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

describe('CounselingQueriesController', () => {
  let controller: CounselingQueriesController;
  let service: jest.Mocked<CounselingSessionsService>;
  let audit: { log: jest.Mock; logAwait: jest.Mock };
  let access: {
    ownCounselor: jest.Mock;
    requireOwnSession: jest.Mock;
    requireWelfareInScope: jest.Mock;
  };

  beforeEach(async () => {
    service = {
      getStatistics: jest.fn().mockResolvedValue({ totalSessions: 0 }),
      findByStudent: jest.fn().mockResolvedValue([]),
      upcomingForCounselor: jest.fn().mockResolvedValue([]),
    } as unknown as jest.Mocked<CounselingSessionsService>;
    access = {
      ownCounselor: jest.fn().mockResolvedValue('staff-1'),
      requireOwnSession: jest.fn().mockResolvedValue(undefined),
      requireWelfareInScope: jest.fn().mockResolvedValue(undefined),
    };
    audit = {
      log: jest.fn(),
      logAwait: jest.fn().mockResolvedValue(undefined),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [CounselingQueriesController],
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
    controller = module.get(CounselingQueriesController);
  });

  afterEach(() => jest.clearAllMocks());

  it('statistics delegates with the optional counselor filter', async () => {
    await controller.statistics(req(), 'c-1');
    expect(access.ownCounselor).toHaveBeenCalledWith('t-1', 'u-1', 'c-1');
    expect(service.getStatistics).toHaveBeenCalledWith(
      't-1',
      SCHOOL_A,
      'staff-1',
    );
    // FR-008: a statistics read is audited with its scope class only.
    expect(audit.log).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'READ',
        resourceType: 'CounselingSession',
        changes: {
          scope: 'statistics',
          category: 'statistics',
          purpose: 'counseling.statistics.read',
        },
      }),
    );
  });

  it('statistics throws Forbidden without tenant context', () => {
    expect(() => controller.statistics(req({ user: {} }))).toThrow(
      ForbiddenException,
    );
  });

  it('history delegates + audits the PII access', async () => {
    await controller.history('stu-1', req(), { limit: 25 });
    expect(service.findByStudent).toHaveBeenCalledWith(
      't-1',
      SCHOOL_A,
      'stu-1',
      { limit: 25 },
      'staff-1',
    );
    expect(audit.log).toHaveBeenCalledWith(
      expect.objectContaining({
        resourceId: 'stu-1',
        changes: {
          scope: 'student-history',
          category: 'session',
          purpose: 'counseling.session.read',
        },
      }),
    );
  });

  it('history throws Forbidden without tenant context', () => {
    expect(() => controller.history('stu-1', req({ user: {} }))).toThrow(
      ForbiddenException,
    );
  });

  it('upcoming durably audits the PII read before loading the sessions', async () => {
    await controller.upcoming('c-1', req(), { limit: 25 });
    expect(access.ownCounselor).toHaveBeenCalledWith('t-1', 'u-1', 'c-1');
    expect(audit.logAwait).toHaveBeenCalledWith({
      tenantId: 't-1',
      userId: 'u-1',
      action: 'READ',
      resourceType: 'CounselingSession',
      resourceId: 'c-1',
      changes: {
        scope: 'counselor-upcoming',
        category: 'session',
        purpose: 'counseling.session.read',
      },
    });
    expect(service.upcomingForCounselor).toHaveBeenCalledWith(
      't-1',
      SCHOOL_A,
      'c-1',
      { limit: 25 },
    );
    expect(audit.logAwait.mock.invocationCallOrder[0]).toBeLessThan(
      service.upcomingForCounselor.mock.invocationCallOrder[0],
    );
  });

  it('does not read upcoming PII until the durable audit promise settles', async () => {
    let releaseAudit!: () => void;
    audit.logAwait.mockReturnValueOnce(
      new Promise<void>((resolve) => {
        releaseAudit = resolve;
      }),
    );

    const pending = controller.upcoming('c-2', req(), { limit: 50 });
    await Promise.resolve();
    expect(service.upcomingForCounselor).not.toHaveBeenCalled();
    releaseAudit();
    await pending;
    expect(service.upcomingForCounselor).toHaveBeenCalledWith(
      't-1',
      SCHOOL_A,
      'c-2',
      { limit: 50 },
    );
  });

  it('upcoming throws Forbidden without tenant context', async () => {
    await expect(
      controller.upcoming('c-1', req({ user: {} })),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });
});
