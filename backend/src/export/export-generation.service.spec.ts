import { NotFoundException } from '@nestjs/common';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { ExportGenerationController } from './export-generation.controller';
import { ExportGenerationService } from './export-generation.service';
import { ExportLifecycleDisabledGuard } from './export-lifecycle-disabled.guard';
import { SNAPSHOT_CONFLICT_LABEL } from './export-paged-read-verdict.helper';

/**
 * Feature 52 generation page check (FR-007, US-52.2). Each describe block is
 * named after the census row id it proves.
 */

const USER = '00000000-0000-4000-8000-0000000000a1';
const TENANT = '00000000-0000-4000-8000-0000000000b1';
const ORG_A = '00000000-0000-4000-8000-0000000000c1';
const JOB = '00000000-0000-4000-8000-0000000000e1';
const NOW = new Date('2026-11-10T15:00:00Z');

const SNAP = 'a'.repeat(64);
const READ = 'b'.repeat(64);
const CHANGED = 'c'.repeat(64);

const generatingJob = (overrides: Record<string, unknown> = {}) => ({
  id: JOB,
  tenant_id: TENANT,
  organization_id: ORG_A,
  requester_id: USER,
  state: 'GENERATING',
  cohort_row_count: 150,
  row_limit: 300,
  ...overrides,
});

const cleanPages = [
  { snapshotDigest: SNAP, readDigest: SNAP, rowCount: 100 },
  { snapshotDigest: READ, readDigest: READ, rowCount: 50 },
];

describe('export generation service', () => {
  const prisma = {
    user_roles: { findMany: jest.fn() },
    export_jobs: { findFirst: jest.fn(), updateMany: jest.fn() },
  };
  let service: ExportGenerationService;

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.user_roles.findMany.mockResolvedValue([
      { role: 'principal', organization_id: ORG_A },
    ]);
    prisma.export_jobs.findFirst.mockResolvedValue(generatingJob());
    prisma.export_jobs.updateMany.mockResolvedValue({ count: 1 });
    service = new ExportGenerationService(prisma as never);
  });

  describe('FR-007 a changed page or row count is a typed conflict that writes no bytes claim', () => {
    it('fails the export with the snapshot conflict label when a page digest changed', async () => {
      const view = await service.recordPagedRead(
        USER,
        TENANT,
        JOB,
        [
          { snapshotDigest: SNAP, readDigest: CHANGED, rowCount: 100 },
          { snapshotDigest: READ, readDigest: READ, rowCount: 50 },
        ],
        NOW,
      );

      expect(view).toMatchObject({
        verdict: 'CONFLICT',
        conflict_label: SNAPSHOT_CONFLICT_LABEL,
        state: 'FAILED',
      });
      expect(prisma.export_jobs.updateMany).toHaveBeenCalledWith({
        where: {
          id: JOB,
          tenant_id: TENANT,
          organization_id: ORG_A,
          state: 'GENERATING',
        },
        data: expect.objectContaining({
          state: 'FAILED',
          completeness: null,
          artifact_row_count: null,
        }),
      });
    });

    it('fails the export when the generated row count differs from the frozen snapshot', async () => {
      const view = await service.recordPagedRead(
        USER,
        TENANT,
        JOB,
        [{ snapshotDigest: SNAP, readDigest: SNAP, rowCount: 99 }],
        NOW,
      );

      expect(view.verdict).toBe('CONFLICT');
      expect(view.state).toBe('FAILED');
    });
  });

  describe('FR-007 row-count and truncation evidence is recorded and a capped result is partial', () => {
    it('labels an over-cap complete read PARTIAL and records the truncation evidence', async () => {
      prisma.export_jobs.findFirst.mockResolvedValue(
        generatingJob({ cohort_row_count: 120, row_limit: 100 }),
      );

      const view = await service.recordPagedRead(
        USER,
        TENANT,
        JOB,
        [
          { snapshotDigest: SNAP, readDigest: SNAP, rowCount: 100 },
          { snapshotDigest: READ, readDigest: READ, rowCount: 20 },
        ],
        NOW,
      );

      expect(view).toMatchObject({
        verdict: 'PARTIAL',
        state: 'PARTIAL',
        truncation: { truncated: true, rowCount: 120, rowCap: 100 },
      });
      expect(prisma.export_jobs.updateMany).toHaveBeenCalledWith({
        where: expect.objectContaining({ state: 'GENERATING' }),
        data: expect.objectContaining({
          state: 'PARTIAL',
          completeness: 'PARTIAL',
          artifact_row_count: 120,
          truncation_evidence: expect.objectContaining({
            verdict: 'PARTIAL',
            truncated: true,
            rowCount: 120,
            rowCap: 100,
          }),
        }),
      });
    });

    it('keeps a clean complete read GENERATING with COMPLETE evidence, never READY', async () => {
      const view = await service.recordPagedRead(
        USER,
        TENANT,
        JOB,
        cleanPages,
        NOW,
      );

      expect(view).toMatchObject({ verdict: 'COMPLETE', state: 'GENERATING' });
      expect(prisma.export_jobs.updateMany).toHaveBeenCalledWith({
        where: expect.objectContaining({ state: 'GENERATING' }),
        data: expect.objectContaining({
          state: 'GENERATING',
          completeness: 'COMPLETE',
          artifact_row_count: 150,
        }),
      });
      expect(
        prisma.export_jobs.updateMany.mock.calls[0][0].data.state,
      ).not.toBe('READY');
    });
  });

  describe('FR-007 a page check is refused outside a bound, generating snapshot', () => {
    it('refuses a job whose cohort is not frozen', async () => {
      prisma.export_jobs.findFirst.mockResolvedValue(
        generatingJob({ cohort_row_count: null }),
      );

      await expect(
        service.recordPagedRead(USER, TENANT, JOB, cleanPages, NOW),
      ).rejects.toMatchObject({ code: ErrorCode.EXPORT_STATE_CONFLICT });
      expect(prisma.export_jobs.updateMany).not.toHaveBeenCalled();
    });

    it('refuses a PARTIAL or FAILED export: a terminal state never moves again', async () => {
      prisma.export_jobs.findFirst.mockResolvedValue(
        generatingJob({ state: 'PARTIAL' }),
      );

      await expect(
        service.recordPagedRead(USER, TENANT, JOB, cleanPages, NOW),
      ).rejects.toBeInstanceOf(DomainException);
      expect(prisma.export_jobs.updateMany).not.toHaveBeenCalled();
    });

    it('answers an absent or sibling-school export as not found', async () => {
      prisma.export_jobs.findFirst.mockResolvedValue(null);

      await expect(
        service.recordPagedRead(USER, TENANT, JOB, cleanPages, NOW),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('fails with a state conflict when the guarded write loses a race', async () => {
      prisma.export_jobs.updateMany.mockResolvedValue({ count: 0 });

      await expect(
        service.recordPagedRead(USER, TENANT, JOB, cleanPages, NOW),
      ).rejects.toMatchObject({ code: ErrorCode.EXPORT_STATE_CONFLICT });
    });
  });

  describe('FR-007 the page check route is disabled in FIRST_SCHOOL_PORTAL_V1', () => {
    it('is refused by the disabled-operation guard before authentication', () => {
      const guards = Reflect.getMetadata(
        GUARDS_METADATA,
        ExportGenerationController,
      ) as unknown[];
      expect(guards[0]).toBe(ExportLifecycleDisabledGuard);
    });
  });
});
