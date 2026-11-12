import { DomainException as F25DomainException } from '../common/errors/domain.exception';
import { ErrorCode as F25ErrorCode } from '../common/errors/error-codes';
import {
  filterException as f25Filter,
} from '../common/filters/error-envelope.fixture';
import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException } from '@nestjs/common';
import { SyncController } from './sync.controller';
import { SyncUpsertService, SyncUpsertResult } from './sync-upsert.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import * as admission from './sync-offline-admission.helper';
import { assertOfflineOperationAdmitted } from '../offline/offline-boundaries.helper';
import { FIRST_SCHOOL_PORTAL_V1_OFFLINE_BOUNDARY } from '../common/graph-offline-boundaries-policy.helper';

describe('SyncController', () => {
  let admissionSpy: jest.SpyInstance;
  let controller: SyncController;

  const mockUpsert = {
    upsert: jest.fn(),
  };

  const mockReq = {
    user: { sub: 'user-1', tenant_id: 'tenant-1' },
    userRoles: ['teacher'],
  } as any;
  const mockReqNoTenant = {
    user: { sub: 'user-1', tenant_id: undefined },
  } as any;

  const okResult: SyncUpsertResult = {
    success: true,
    id: 'rec-1',
    server_updated_at: new Date('2026-06-12T00:00:00.000Z').toISOString(),
    created: true,
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [SyncController],
      providers: [{ provide: SyncUpsertService, useValue: mockUpsert }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<SyncController>(SyncController);
    // Feature 27: the legacy behaviour cases below run as if the record type's
    // operation were admitted; the admission describe restores the real gate.
    admissionSpy = jest
      .spyOn(admission, 'assertSyncReplayAdmitted')
      .mockImplementation(() => undefined);
  });

  afterEach(() => {
    jest.clearAllMocks();
    admissionSpy.mockRestore();
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  // ── syncTable (POST /sync/:table — legacy PWA) ─────────────────────

  describe('syncTable', () => {
    it('R7-10: persists the offline record via SyncUpsertService (not a no-op)', async () => {
      mockUpsert.upsert.mockResolvedValue(okResult);
      const data = {
        id: 'rec-1',
        class_id: 'class-1',
        date: '2026-06-12',
        status: 'present',
      } as any;

      const result = await controller.syncTable(
        mockReq,
        'attendance_records',
        data,
      );

      expect(result).toEqual(okResult);
      // The real record body (with field values) is forwarded — the create is
      // actually written, not reported success while dropped. The caller's roles
      // are threaded through for the grade object-level authz.
      expect(mockUpsert.upsert).toHaveBeenCalledWith(
        'attendance_records',
        data,
        'user-1',
        'tenant-1',
        ['teacher'],
      );
    });

    it('R7-10: persists a create that carries a client UUID (insert path)', async () => {
      mockUpsert.upsert.mockResolvedValue({ ...okResult, created: true });
      const data = {
        id: '11111111-1111-1111-1111-111111111111',
        student_id: 's-1',
        marks_obtained: 80,
        max_marks: 100,
      } as any;

      const result = await controller.syncTable(mockReq, 'grades', data);

      expect((result as SyncUpsertResult).created).toBe(true);
      expect(mockUpsert.upsert).toHaveBeenCalledWith(
        'grades',
        data,
        'user-1',
        'tenant-1',
        ['teacher'],
      );
    });

    it('FR-009 refuses POST /sync/clinic_visits with zero writes', async () => {
      const data = {
        id: 'rec-1',
        student_id: 'stu-1',
        complaint: 'headache',
        diagnosis: 'dx',
        prescription: 'rx',
      } as any;
      await expect(
        controller.syncTable(mockReq, 'clinic_visits', data),
      ).rejects.toThrow(BadRequestException);
      expect(mockUpsert.upsert).not.toHaveBeenCalled();
    });

    it('should throw BadRequestException for disallowed table via legacy route', async () => {
      const data = { id: 'rec-1' } as any;
      await expect(
        controller.syncTable(mockReq, 'invoices', data),
      ).rejects.toThrow(BadRequestException);
      expect(mockUpsert.upsert).not.toHaveBeenCalled();
    });

    it('should throw BadRequestException when tenant_id is missing', async () => {
      const data = { id: 'rec-1' } as any;
      await expect(
        controller.syncTable(mockReqNoTenant, 'grades', data),
      ).rejects.toThrow(BadRequestException);
      expect(mockUpsert.upsert).not.toHaveBeenCalled();
    });

    it('propagates a 409 SYNC_CONFLICT so the PWA queue can surface it (not a fake success)', async () => {
      mockUpsert.upsert.mockRejectedValue(
        new DomainException(
          ErrorCode.SYNC_CONFLICT,
          'Record was modified by another client',
          {},
        ),
      );
      const data = { id: 'rec-1', _base_updated_at: '2026-01-01' } as any;
      await expect(
        controller.syncTable(mockReq, 'grades', data),
      ).rejects.toBeInstanceOf(DomainException);
    });

    it('propagates a read-only-table rejection from the upsert service', async () => {
      // students/classes are in ALLOWED_SYNC_TABLES but have no write DTO, so
      // the upsert service rejects them — an explicit error, never fake success.
      mockUpsert.upsert.mockRejectedValue(
        new BadRequestException(`Table 'students' is read-only for sync push`),
      );
      const data = { id: 'rec-1' } as any;
      await expect(
        controller.syncTable(mockReq, 'students', data),
      ).rejects.toThrow(BadRequestException);
    });

    it('lets DB errors propagate (non-2xx ⇒ queue retries, no silent drop)', async () => {
      mockUpsert.upsert.mockRejectedValue(new Error('DB error'));
      const data = { id: 'rec-1' } as any;
      await expect(
        controller.syncTable(mockReq, 'grades', data),
      ).rejects.toThrow('DB error');
    });
  });

  describe('feature 27: release admission (FIRST_SCHOOL_PORTAL_V1 admits no native operation)', () => {
    beforeEach(() => admissionSpy.mockRestore());

    it.each(['attendance_records', 'grades', 'clinic_visits', 'security_rounds', 'students', 'classes', 'arbitrary_http'])(
      'POST /sync/%s answers RELEASE.OPERATION.DISABLED before any tenant check or write',
      async (table) => {
        await expect(
          controller.syncTable(mockReqNoTenant, table, { id: 'r1' } as any),
        ).rejects.toMatchObject({
          status: 404,
          response: { code: 'RELEASE.OPERATION.DISABLED' },
        });
        expect(mockUpsert.upsert).not.toHaveBeenCalled();
      },
    );

    it('an admitted offline attendance operation reaches the existing tenant-scoped upsert', async () => {
      const profile = {
        ...FIRST_SCHOOL_PORTAL_V1_OFFLINE_BOUNDARY,
        nativeOperations: [
          { catalogueOperationId: 'attendance.capture.commit', offline: true, effectfulProvider: false },
        ],
      };
      // Same gate, evaluated against an admitting profile (no recursion: the
      // pure predicate is called, not the spied assertion).
      admissionSpy = jest
        .spyOn(admission, 'assertSyncReplayAdmitted')
        .mockImplementation((table: string) =>
          assertOfflineOperationAdmitted(
            admission.syncReplayAdmitted(table, profile),
            'test',
          ),
        );
      mockUpsert.upsert.mockResolvedValue(okResult);
      await expect(
        controller.syncTable(mockReq, 'attendance_records', { id: 'rec-1' } as any),
      ).resolves.toEqual(okResult);
      await expect(
        controller.syncTable(mockReq, 'grades', { id: 'g1' } as any),
      ).rejects.toMatchObject({ status: 404 });
      expect(mockUpsert.upsert).toHaveBeenCalledTimes(1);
    });
  });
});

describe('feature 25 native offline journeys anchors', () => {
  it('primitive: BP-BLUEPRINT-0389-AC-001: Trigger validation, authentication, forbidden/non-disclosing lookup, conflict', () => {
    const cases = [
      F25ErrorCode.AUTH_SESSION_EXPIRED,
      F25ErrorCode.RESOURCE_NOT_FOUND,
      F25ErrorCode.SYNC_CONFLICT,
      F25ErrorCode.SYNC_QUEUE_FULL,
      F25ErrorCode.PROVIDER_SERVICE_DEGRADED,
    ].map((code) => f25Filter(new F25DomainException(code, 'x')));
    expect(cases.map((r) => r.status)).toEqual([401, 404, 409, 429, 503]);
    expect(new Set(cases.map((r) => r.body.error.code)).size).toBe(5);
  });
});
