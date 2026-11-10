import { NotFoundException } from '@nestjs/common';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { ExportLifecycleDisabledGuard } from './export-lifecycle-disabled.guard';
import { ExportRetentionController } from './export-retention.controller';
import { ExportRetentionService } from './export-retention.service';
import type { ReleaseRetentionProfile } from './retained-report-policy.helper';

/**
 * Feature 52 retained offline report (FR-017, BP-EXPORT-RETRIEVE-001). Each
 * describe block is named after the census row id it proves.
 */

const USER = '00000000-0000-4000-8000-0000000000a1';
const TENANT = '00000000-0000-4000-8000-0000000000b1';
const ORG_A = '00000000-0000-4000-8000-0000000000c1';
const JOB = '00000000-0000-4000-8000-0000000000e1';
const ASOF = new Date('2026-11-10T09:30:00.000Z');
const EXPIRES = new Date('2026-11-17T09:30:00.000Z');

const APPROVED: ReleaseRetentionProfile = {
  profileId: 'TEST_PROFILE_WITH_RETENTION',
  retainedOfflineReportsApproved: true,
};

const readyJob = (overrides: Record<string, unknown> = {}) => ({
  id: JOB,
  tenant_id: TENANT,
  organization_id: ORG_A,
  state: 'READY',
  as_of: ASOF,
  retain_until: EXPIRES,
  state_changed_at: ASOF,
  ...overrides,
});

const retainedRow = (overrides: Record<string, unknown> = {}) => ({
  export_id: JOB,
  as_of: ASOF,
  expires_at: EXPIRES,
  revoked_at: null,
  ...overrides,
});

describe('export retention service', () => {
  const prisma = {
    user_roles: { findMany: jest.fn() },
    export_jobs: { findFirst: jest.fn() },
    export_retained_reports: { create: jest.fn(), findFirst: jest.fn() },
  };
  let service: ExportRetentionService;

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.user_roles.findMany.mockResolvedValue([
      { role: 'principal', organization_id: ORG_A },
    ]);
    prisma.export_jobs.findFirst.mockResolvedValue(readyJob());
    prisma.export_retained_reports.create.mockResolvedValue({ id: 'r-1' });
    prisma.export_retained_reports.findFirst.mockResolvedValue(retainedRow());
    service = new ExportRetentionService(prisma as never);
  });

  describe('FR-017 FIRST_SCHOOL_PORTAL_V1 approves no retained report', () => {
    it('refuses to retain with the disabled-operation code before any read or write', async () => {
      await expect(service.retain(USER, TENANT, JOB)).rejects.toMatchObject({
        code: ErrorCode.RELEASE_OPERATION_DISABLED,
      });
      expect(prisma.export_jobs.findFirst).not.toHaveBeenCalled();
      expect(prisma.export_retained_reports.create).not.toHaveBeenCalled();
    });

    it('locks an offline view with PURGE NOT_APPROVED and never renews authority', async () => {
      const view = await service.offlineView(USER, TENANT, JOB, ASOF);

      expect(view).toEqual({
        export_id: JOB,
        action: 'PURGE',
        reason: 'NOT_APPROVED',
        renewsAuthority: false,
      });
    });

    it('is refused by the route guard before authentication', () => {
      const guards = Reflect.getMetadata(
        GUARDS_METADATA,
        ExportRetentionController,
      ) as unknown[];
      expect(guards[0]).toBe(ExportLifecycleDisabledGuard);
    });
  });

  describe('FR-017 an approved retained report stores its as-of identity and expiry', () => {
    it('writes one scoped row whose expiry is the retention end and returns the as-of identity', async () => {
      const view = await service.retain(USER, TENANT, JOB, APPROVED);

      expect(prisma.export_retained_reports.create).toHaveBeenCalledWith({
        data: {
          tenant_id: TENANT,
          organization_id: ORG_A,
          export_id: JOB,
          as_of: ASOF,
          expires_at: EXPIRES,
        },
      });
      expect(view).toEqual({
        export_id: JOB,
        as_of: ASOF.toISOString(),
        expires_at: EXPIRES.toISOString(),
      });
    });

    it('refuses to retain a PARTIAL or FAILED export', async () => {
      prisma.export_jobs.findFirst.mockResolvedValue(
        readyJob({ state: 'PARTIAL' }),
      );

      await expect(
        service.retain(USER, TENANT, JOB, APPROVED),
      ).rejects.toMatchObject({ code: ErrorCode.EXPORT_STATE_CONFLICT });
      expect(prisma.export_retained_reports.create).not.toHaveBeenCalled();
    });

    it('refuses a retention with no as-of identity or no retention end', async () => {
      prisma.export_jobs.findFirst.mockResolvedValue(readyJob({ as_of: null }));

      await expect(
        service.retain(USER, TENANT, JOB, APPROVED),
      ).rejects.toBeInstanceOf(DomainException);
      expect(prisma.export_retained_reports.create).not.toHaveBeenCalled();
    });

    it('answers a second retention of the same export with a state conflict', async () => {
      const { Prisma } = jest.requireActual('@prisma/client');
      prisma.export_retained_reports.create.mockRejectedValue(
        new Prisma.PrismaClientKnownRequestError('unique', {
          code: 'P2002',
          clientVersion: 'test',
        }),
      );

      await expect(
        service.retain(USER, TENANT, JOB, APPROVED),
      ).rejects.toMatchObject({ code: ErrorCode.EXPORT_STATE_CONFLICT });
    });
  });

  describe('FR-017 the offline copy shows as-of identity and locks on expiry or revocation', () => {
    it('shows the as-of identity while the retained copy is in date and not revoked', async () => {
      prisma.export_retained_reports.findFirst.mockResolvedValue(retainedRow());
      // Approved profile for the decision; the stored row is still checked.
      const view = await service.offlineView(
        USER,
        TENANT,
        JOB,
        new Date('2026-11-11T09:30:00.000Z'),
        APPROVED,
      );

      expect(view).toEqual({
        export_id: JOB,
        action: 'VIEW',
        asOf: ASOF.toISOString(),
        renewsAuthority: false,
      });
    });

    it('purges the copy once its expiry has passed', async () => {
      const view = await service.offlineView(
        USER,
        TENANT,
        JOB,
        EXPIRES,
        APPROVED,
      );

      expect(view).toMatchObject({ action: 'PURGE', reason: 'EXPIRED' });
    });

    it('purges the copy when the export was revoked, even if the row was never stamped', async () => {
      prisma.export_jobs.findFirst.mockResolvedValue(
        readyJob({
          state: 'REVOKED_FOR_FUTURE_ACCESS',
          state_changed_at: new Date('2026-11-10T12:00:00.000Z'),
        }),
      );

      const view = await service.offlineView(
        USER,
        TENANT,
        JOB,
        new Date('2026-11-11T09:30:00.000Z'),
        APPROVED,
      );

      expect(view).toMatchObject({ action: 'PURGE', reason: 'REVOKED' });
    });
  });

  describe('FR-017 a retained report is scoped to the caller school', () => {
    it('answers a sibling-school or absent export as not found', async () => {
      prisma.export_jobs.findFirst.mockResolvedValue(null);

      await expect(
        service.offlineView(USER, TENANT, JOB, ASOF, APPROVED),
      ).rejects.toBeInstanceOf(NotFoundException);
    });
  });
});
