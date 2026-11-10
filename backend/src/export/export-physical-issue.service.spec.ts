import { NotFoundException } from '@nestjs/common';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { ExportLifecycleDisabledGuard } from './export-lifecycle-disabled.guard';
import { ExportPhysicalIssueController } from './export-physical-issue.controller';
import { ExportPhysicalIssueService } from './export-physical-issue.service';

/**
 * Feature 52 physical issue (FR-016, BP-EXPORT-RETRIEVE-001). Each describe
 * block is named after the census row id it proves.
 */

const USER = '00000000-0000-4000-8000-0000000000a1';
const TENANT = '00000000-0000-4000-8000-0000000000b1';
const ORG_A = '00000000-0000-4000-8000-0000000000c1';
const JOB = '00000000-0000-4000-8000-0000000000e1';
const RECIPIENT = '00000000-0000-4000-8000-0000000000f1';
const NOW = new Date('2026-11-10T15:00:00Z');

const readyJob = (overrides: Record<string, unknown> = {}) => ({
  id: JOB,
  tenant_id: TENANT,
  organization_id: ORG_A,
  requester_id: USER,
  purpose: 'ADMINISTRATIVE_REPORT',
  state: 'READY',
  ...overrides,
});

const confirmed = {
  tenant_id: TENANT,
  export_id: JOB,
  recipient_id: RECIPIENT,
  confirmed_at: NOW,
  revoked_at: null,
};

describe('export physical issue service', () => {
  const prisma = {
    user_roles: { findMany: jest.fn() },
    export_jobs: { findFirst: jest.fn() },
    export_recipients: { findFirst: jest.fn() },
    export_physical_issues: { create: jest.fn(), findFirst: jest.fn() },
  };
  let service: ExportPhysicalIssueService;

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.user_roles.findMany.mockResolvedValue([
      { role: 'principal', organization_id: ORG_A },
    ]);
    prisma.export_jobs.findFirst.mockResolvedValue(readyJob());
    prisma.export_recipients.findFirst.mockResolvedValue(confirmed);
    prisma.export_physical_issues.create.mockResolvedValue({ id: 'issue-1' });
    service = new ExportPhysicalIssueService(prisma as never);
  });

  describe('FR-016 physical issue is disabled in FIRST_SCHOOL_PORTAL_V1', () => {
    it('refuses with the registered disabled-operation code before any domain read', async () => {
      await expect(
        service.recordPhysicalIssue(USER, TENANT, JOB, RECIPIENT, NOW),
      ).rejects.toMatchObject({
        code: ErrorCode.RELEASE_OPERATION_DISABLED,
      });
      expect(prisma.export_jobs.findFirst).not.toHaveBeenCalled();
      expect(prisma.export_physical_issues.create).not.toHaveBeenCalled();
    });

    it('is refused by the route guard before authentication', () => {
      const guards = Reflect.getMetadata(
        GUARDS_METADATA,
        ExportPhysicalIssueController,
      ) as unknown[];
      expect(guards[0]).toBe(ExportLifecycleDisabledGuard);
    });
  });

  describe('FR-016 an enabled physical issue retains the recipient and custody receipt', () => {
    it('writes the custody row scoped to tenant and leaf and returns the receipt', async () => {
      const view = await service.recordPhysicalIssue(
        USER,
        TENANT,
        JOB,
        RECIPIENT,
        NOW,
        true,
      );

      expect(prisma.export_jobs.findFirst).toHaveBeenCalledWith({
        where: expect.objectContaining({
          id: JOB,
          tenant_id: TENANT,
          organization_id: { in: [ORG_A] },
        }),
      });
      expect(prisma.export_physical_issues.create).toHaveBeenCalledWith({
        data: {
          tenant_id: TENANT,
          organization_id: ORG_A,
          export_id: JOB,
          recipient_id: RECIPIENT,
          issued_by: USER,
          issued_at: NOW,
        },
      });
      expect(view).toEqual({
        export_id: JOB,
        recipientId: RECIPIENT,
        issuedBy: USER,
        issuedAt: NOW.toISOString(),
        custody: 'HANDED_OVER',
      });
    });

    it('replays the same recipient with the recorded receipt and no second effect', async () => {
      const { Prisma } = jest.requireActual('@prisma/client');
      prisma.export_physical_issues.create.mockRejectedValue(
        new Prisma.PrismaClientKnownRequestError('unique', {
          code: 'P2002',
          clientVersion: 'test',
        }),
      );
      const earlier = new Date('2026-11-10T14:00:00Z');
      prisma.export_physical_issues.findFirst.mockResolvedValue({
        issued_at: earlier,
      });

      const view = await service.recordPhysicalIssue(
        USER,
        TENANT,
        JOB,
        RECIPIENT,
        NOW,
        true,
      );

      expect(view.issuedAt).toBe(earlier.toISOString());
      expect(prisma.export_physical_issues.findFirst).toHaveBeenCalledWith({
        where: {
          tenant_id: TENANT,
          export_id: JOB,
          recipient_id: RECIPIENT,
        },
      });
    });
  });

  describe('FR-016 the physical issue is refused for an unconfirmed recipient or a non-ready export', () => {
    it('refuses a substituted or unconfirmed recipient before writing a receipt', async () => {
      prisma.export_recipients.findFirst.mockResolvedValue({
        ...confirmed,
        revoked_at: NOW,
      });

      await expect(
        service.recordPhysicalIssue(USER, TENANT, JOB, RECIPIENT, NOW, true),
      ).rejects.toMatchObject({
        code: ErrorCode.EXPORT_RECIPIENT_MISMATCH,
      });
      expect(prisma.export_physical_issues.create).not.toHaveBeenCalled();
    });

    it('refuses a recipient that was never recorded for the export', async () => {
      prisma.export_recipients.findFirst.mockResolvedValue(null);

      await expect(
        service.recordPhysicalIssue(USER, TENANT, JOB, RECIPIENT, NOW, true),
      ).rejects.toBeInstanceOf(DomainException);
      expect(prisma.export_physical_issues.create).not.toHaveBeenCalled();
    });

    it('refuses a PARTIAL export: only READY can be issued', async () => {
      prisma.export_jobs.findFirst.mockResolvedValue(
        readyJob({ state: 'PARTIAL' }),
      );

      await expect(
        service.recordPhysicalIssue(USER, TENANT, JOB, RECIPIENT, NOW, true),
      ).rejects.toMatchObject({ code: ErrorCode.EXPORT_STATE_CONFLICT });
      expect(prisma.export_physical_issues.create).not.toHaveBeenCalled();
    });

    it('answers a sibling-school or absent export as not found', async () => {
      prisma.export_jobs.findFirst.mockResolvedValue(null);

      await expect(
        service.recordPhysicalIssue(USER, TENANT, JOB, RECIPIENT, NOW, true),
      ).rejects.toBeInstanceOf(NotFoundException);
    });
  });
});
