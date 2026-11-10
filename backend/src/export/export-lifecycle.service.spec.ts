import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { ExportLifecycleController } from './export-lifecycle.controller';
import { ExportLifecycleDisabledGuard } from './export-lifecycle-disabled.guard';
import {
  EXPORT_DEFAULT_BYTE_LIMIT,
  EXPORT_DEFAULT_ROW_LIMIT,
  ExportLifecycleService,
} from './export-lifecycle.service';

/**
 * Feature 52 export lifecycle (FR-004, FR-005, US-52.2). Each describe block is
 * named after the census row id it proves.
 */

const USER = '00000000-0000-4000-8000-0000000000a1';
const TENANT = '00000000-0000-4000-8000-0000000000b1';
const ORG_A = '00000000-0000-4000-8000-0000000000c1';
const ORG_B = '00000000-0000-4000-8000-0000000000c2';
const INTENT = '00000000-0000-4000-8000-0000000000d1';
const JOB = '00000000-0000-4000-8000-0000000000e1';

const jobRow = (overrides: Record<string, unknown> = {}) => ({
  id: JOB,
  tenant_id: TENANT,
  organization_id: ORG_A,
  requester_id: USER,
  purpose: 'ADMINISTRATIVE_REPORT',
  catalogue_operation_id: 'EXPORT.PURPOSE.ADMINISTRATIVE_REPORT',
  intent_id: INTENT,
  state: 'REQUESTED',
  filters: { term: 't1' },
  completeness: null,
  expires_at: null,
  created_at: new Date('2026-11-10T15:00:00Z'),
  state_changed_at: new Date('2026-11-10T15:00:00Z'),
  ...overrides,
});

function uniqueViolation(): Error {
  const { Prisma } = jest.requireActual('@prisma/client');
  return new Prisma.PrismaClientKnownRequestError('unique', {
    code: 'P2002',
    clientVersion: 'test',
  });
}

describe('export lifecycle service', () => {
  const prisma = {
    profiles: { findUnique: jest.fn() },
    user_roles: { findMany: jest.fn() },
    export_jobs: {
      create: jest.fn(),
      findUnique: jest.fn(),
      findFirst: jest.fn(),
      updateMany: jest.fn(),
    },
  };
  let service: ExportLifecycleService;

  const schoolA = [{ role: 'principal', organization_id: ORG_A }];

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: TENANT });
    prisma.user_roles.findMany.mockResolvedValue(schoolA);
    service = new ExportLifecycleService(prisma as never);
  });

  describe('FR-004 request binds requester, purpose, scope, filters and limits', () => {
    it('creates one REQUESTED job with the purpose catalogue id and the default limits', async () => {
      prisma.export_jobs.create.mockResolvedValue(jobRow());

      const view = await service.requestExport(USER, {
        organizationId: ORG_A,
        purpose: 'ADMINISTRATIVE_REPORT',
        intentId: INTENT,
        filters: { term: 't1' },
      });

      expect(view).toMatchObject({
        id: JOB,
        state: 'REQUESTED',
        catalogue_operation_id: 'EXPORT.PURPOSE.ADMINISTRATIVE_REPORT',
      });
      expect(prisma.export_jobs.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          tenant_id: TENANT,
          organization_id: ORG_A,
          requester_id: USER,
          intent_id: INTENT,
          state: 'REQUESTED',
          filters: { term: 't1' },
          row_limit: EXPORT_DEFAULT_ROW_LIMIT,
          byte_limit: EXPORT_DEFAULT_BYTE_LIMIT,
        }),
      });
    });

    it('never returns a storage path or artifact digest in the safe view', async () => {
      prisma.export_jobs.create.mockResolvedValue(
        jobRow({ artifact_digest: 'deadbeef', snapshot_ref: 'x' }),
      );
      const view = await service.requestExport(USER, {
        organizationId: ORG_A,
        purpose: 'ADMINISTRATIVE_REPORT',
        intentId: INTENT,
        filters: {},
      });
      expect(Object.keys(view)).not.toEqual(
        expect.arrayContaining(['artifact_digest', 'snapshot_ref']),
      );
    });

    it('refuses an unsupported purpose before any write', async () => {
      await expect(
        service.requestExport(USER, {
          organizationId: ORG_A,
          purpose: 'PAYROLL_BANK' as never,
          intentId: INTENT,
          filters: {},
        }),
      ).rejects.toBeInstanceOf(DomainException);
      expect(prisma.export_jobs.create).not.toHaveBeenCalled();
    });
  });

  describe('FR-004 duplicate intent returns the same job, a different request conflicts', () => {
    it('returns the existing job for the same intent, requester, purpose, school and filters', async () => {
      prisma.export_jobs.create.mockRejectedValue(uniqueViolation());
      prisma.export_jobs.findUnique.mockResolvedValue(jobRow());

      const view = await service.requestExport(USER, {
        organizationId: ORG_A,
        purpose: 'ADMINISTRATIVE_REPORT',
        intentId: INTENT,
        filters: { term: 't1' },
      });

      expect(view.id).toBe(JOB);
      expect(prisma.export_jobs.findUnique).toHaveBeenCalledWith({
        where: {
          tenant_id_intent_id: { tenant_id: TENANT, intent_id: INTENT },
        },
      });
    });

    it('conflicts when the same intent key carries a different filter set', async () => {
      prisma.export_jobs.create.mockRejectedValue(uniqueViolation());
      prisma.export_jobs.findUnique.mockResolvedValue(jobRow());

      await expect(
        service.requestExport(USER, {
          organizationId: ORG_A,
          purpose: 'ADMINISTRATIVE_REPORT',
          intentId: INTENT,
          filters: { term: 't2' },
        }),
      ).rejects.toMatchObject({ code: ErrorCode.EXPORT_INTENT_CONFLICT });
    });
  });

  describe('US-52.2 school scope is checked before any export is created', () => {
    it('refuses a request for a school outside the caller scope', async () => {
      await expect(
        service.requestExport(USER, {
          organizationId: ORG_B,
          purpose: 'ADMINISTRATIVE_REPORT',
          intentId: INTENT,
          filters: {},
        }),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(prisma.export_jobs.create).not.toHaveBeenCalled();
    });

    it('reads a job only inside the requester and current school scope; an absent job is not found', async () => {
      prisma.export_jobs.findFirst.mockResolvedValue(null);

      await expect(service.getExport(USER, JOB)).rejects.toBeInstanceOf(
        NotFoundException,
      );
      expect(prisma.export_jobs.findFirst).toHaveBeenCalledWith({
        where: {
          id: JOB,
          tenant_id: TENANT,
          requester_id: USER,
          organization_id: { in: [ORG_A] },
        },
      });
    });
  });

  describe('FR-004 an unregistered stored lifecycle state fails closed', () => {
    it('refuses to return a job whose stored state is not in the registered lifecycle', async () => {
      prisma.export_jobs.findFirst.mockResolvedValue(
        jobRow({ state: 'LEGACY_READY' }),
      );

      await expect(service.getExport(USER, JOB)).rejects.toThrow(
        'unregistered lifecycle state',
      );
    });
  });

  describe('FR-005 cancellation ends in FAILED and never in READY', () => {
    it('cancels a REQUESTED job to FAILED with a guarded write', async () => {
      prisma.export_jobs.findFirst
        .mockResolvedValueOnce(jobRow({ state: 'REQUESTED' }))
        .mockResolvedValueOnce(jobRow({ state: 'FAILED' }));
      prisma.export_jobs.updateMany.mockResolvedValue({ count: 1 });

      const view = await service.cancelExport(USER, JOB);

      expect(view.state).toBe('FAILED');
      expect(prisma.export_jobs.updateMany).toHaveBeenCalledWith({
        where: expect.objectContaining({ state: 'REQUESTED', id: JOB }),
        data: expect.objectContaining({ state: 'FAILED' }),
      });
    });

    it('answers a replayed cancel with the same FAILED state and no second write', async () => {
      prisma.export_jobs.findFirst.mockResolvedValue(
        jobRow({ state: 'FAILED' }),
      );

      const view = await service.cancelExport(USER, JOB);

      expect(view.state).toBe('FAILED');
      expect(prisma.export_jobs.updateMany).not.toHaveBeenCalled();
    });

    it('refuses to cancel a READY export, so cancellation never rewrites a ready artifact', async () => {
      prisma.export_jobs.findFirst.mockResolvedValue(
        jobRow({ state: 'READY' }),
      );

      await expect(service.cancelExport(USER, JOB)).rejects.toMatchObject({
        code: ErrorCode.EXPORT_STATE_CONFLICT,
      });
      expect(prisma.export_jobs.updateMany).not.toHaveBeenCalled();
    });
  });
});

describe('US-52.2 lifecycle routes are disabled in FIRST_SCHOOL_PORTAL_V1', () => {
  it('runs ExportLifecycleDisabledGuard before authentication on every route', () => {
    const guards: unknown[] = Reflect.getMetadata(
      GUARDS_METADATA,
      ExportLifecycleController,
    );
    expect(guards[0]).toBe(ExportLifecycleDisabledGuard);
  });

  it('refuses with RELEASE.OPERATION.DISABLED before any domain read', () => {
    let caught: unknown;
    try {
      new ExportLifecycleDisabledGuard().canActivate();
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(DomainException);
    expect(caught).toMatchObject({
      code: ErrorCode.RELEASE_OPERATION_DISABLED,
    });
  });
});
