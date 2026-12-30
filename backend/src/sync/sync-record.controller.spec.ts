import { DomainException as F25DomainException } from '../common/errors/domain.exception';
import { ErrorCode as F25ErrorCode } from '../common/errors/error-codes';
import { filterException as f25Filter } from '../common/filters/error-envelope.fixture';
import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException } from '@nestjs/common';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { SyncRecordController } from './sync-record.controller';
import { SyncHelperService } from './sync-helper.service';
import { SyncUpsertService } from './sync-upsert.service';
import { SyncDeleteAuthzService } from './sync-delete-authz.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import * as admission from './sync-offline-admission.helper';
import { FIRST_SCHOOL_PORTAL_V1_OFFLINE_BOUNDARY } from '../common/graph-offline-boundaries-policy.helper';

describe('SyncRecordController', () => {
  let admissionSpy: jest.SpyInstance;
  let controller: SyncRecordController;

  const mockHelper = {
    touchUpdatedAtSafe: jest.fn(),
    softDeleteSafe: jest.fn(),
    deleteAtBase: jest.fn(),
    queryTableSafe: jest.fn(),
  };
  const mockUpsert = { upsert: jest.fn() };
  // assertCanDelete resolves (authorized) by default; tests override to reject.
  const mockDeleteAuthz = { assertCanDelete: jest.fn() };

  const mockReq = {
    user: { sub: 'user-1', tenant_id: 'tenant-1' },
    userRoles: ['teacher'],
  } as any;
  const mockReqNoTenant = {
    user: { sub: 'user-1', tenant_id: undefined },
  } as any;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [SyncRecordController],
      providers: [
        { provide: SyncHelperService, useValue: mockHelper },
        { provide: SyncUpsertService, useValue: mockUpsert },
        { provide: SyncDeleteAuthzService, useValue: mockDeleteAuthz },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<SyncRecordController>(SyncRecordController);
    // Feature 27: the legacy behaviour cases below run as if the record type's
    // operation were admitted; the admission describe restores the real gate.
    admissionSpy = jest
      .spyOn(admission, 'assertSyncReplayAdmitted')
      .mockImplementation(() => undefined);
    // Default: authorized. Delete tests that assert rejection override this with
    // mockRejectedValueOnce so the implementation does not leak across tests
    // (clearAllMocks resets calls, not mockRejectedValue implementations).
    mockDeleteAuthz.assertCanDelete.mockResolvedValue(undefined);
  });

  afterEach(() => {
    jest.clearAllMocks();
    admissionSpy.mockRestore();
  });

  it('keeps authentication and role guards wired on every sync-record route', () => {
    const guards = Reflect.getMetadata(GUARDS_METADATA, SyncRecordController);

    expect(guards).toEqual(expect.arrayContaining([SupabaseGuard, RolesGuard]));
  });

  // ── rate limiting (@Throttle on sync write endpoints) ───────────────
  // The throttler decorator records limit/ttl under THROTTLER:<key>-<name>
  // metadata keys on each handler. Bounds the mobile sync write rate.
  describe('@Throttle rate limiting', () => {
    it.each([['syncRecordCreate'], ['syncRecordUpdate'], ['syncRecordDelete']])(
      'caps %s at 120 writes/min/client',
      (handler) => {
        const fn = (SyncRecordController.prototype as any)[handler];
        // Overrides the named 'long' throttler tier (app.module defines
        // short/medium/long); 'default' is not a configured tier so would be inert.
        const limit = Reflect.getMetadata('THROTTLER:LIMITlong', fn);
        const ttl = Reflect.getMetadata('THROTTLER:TTLlong', fn);
        expect(limit).toBe(120);
        expect(ttl).toBe(60000);
      },
    );
  });

  // ── syncRecordCreate (POST /sync/record/:table) ────────────────────

  describe('syncRecordCreate', () => {
    it('persists via the upsert service (server-derived userId/tenantId) and returns its result', async () => {
      const upsertResult = {
        success: true,
        id: 'rec-1',
        server_updated_at: 'x',
        created: true,
      };
      mockUpsert.upsert.mockResolvedValue(upsertResult);
      const data = { id: 'rec-1', class_id: 'c1', date: '2026-06-01' } as any;
      const result = await controller.syncRecordCreate(
        mockReq,
        { table: 'attendance_records' },
        data,
      );
      expect(result).toBe(upsertResult);
      // The caller's normalized roles are threaded through so the grade upsert
      // can apply the same object-level authz the online POST /grades path uses.
      expect(mockUpsert.upsert).toHaveBeenCalledWith(
        'attendance_records',
        data,
        'user-1',
        'tenant-1',
        ['teacher'],
      );
    });

    it('throws BadRequestException for a disallowed table (before the service)', async () => {
      await expect(
        controller.syncRecordCreate(mockReq, { table: 'payments' }, {
          id: 'rec-1',
        } as never),
      ).rejects.toThrow(BadRequestException);
      expect(mockUpsert.upsert).not.toHaveBeenCalled();
    });

    it('throws BadRequestException when tenant_id is missing', async () => {
      await expect(
        controller.syncRecordCreate(mockReqNoTenant, { table: 'grades' }, {
          id: 'rec-1',
        } as never),
      ).rejects.toThrow(BadRequestException);
    });

    it('propagates a conflict/validation error from the service (no swallowing)', async () => {
      mockUpsert.upsert.mockRejectedValue(new Error('SYNC.CONFLICT'));
      await expect(
        controller.syncRecordCreate(mockReq, { table: 'grades' }, {
          id: 'rec-1',
        } as never),
      ).rejects.toThrow('SYNC.CONFLICT');
    });
  });

  // ── syncRecordUpdate (PATCH /sync/record/:table/:id) ───────────────

  describe('syncRecordUpdate', () => {
    it('merges the path id into the body and calls upsert', async () => {
      const upsertResult = {
        success: true,
        id: 'rec-1',
        server_updated_at: 'x',
        created: false,
      };
      mockUpsert.upsert.mockResolvedValue(upsertResult);
      const result = await controller.syncRecordUpdate(
        mockReq,
        { table: 'attendance_records', id: 'rec-1' },
        { status: 'submitted' } as any,
      );
      expect(result).toBe(upsertResult);
      expect(mockUpsert.upsert).toHaveBeenCalledWith(
        'attendance_records',
        { status: 'submitted', id: 'rec-1' },
        'user-1',
        'tenant-1',
        ['teacher'],
      );
    });
  });

  // ── syncRecordDelete (DELETE /sync/record/:table/:id) ───────────────

  describe('syncRecordDelete', () => {
    it('should soft-delete for allowed table (authorized owner)', async () => {
      mockDeleteAuthz.assertCanDelete.mockResolvedValue(undefined);
      mockHelper.deleteAtBase.mockResolvedValue(undefined);
      const reqWithRoles = {
        user: { sub: 'user-1', tenant_id: 'tenant-1' },
        userRoles: ['teacher'],
      } as any;
      const result = await controller.syncRecordDelete(reqWithRoles, {
        table: 'attendance_records',
        id: 'rec-1',
      });
      expect(result).toEqual({ success: true });
      // Per-table authz runs BEFORE the delete, with server-derived ids/roles.
      expect(mockDeleteAuthz.assertCanDelete).toHaveBeenCalledWith(
        'attendance_records',
        'rec-1',
        'tenant-1',
        'user-1',
        ['teacher'],
      );
      // FR-032: the delete is made against the base version the client sent.
      expect(mockHelper.deleteAtBase).toHaveBeenCalledWith(
        'attendance_records',
        'rec-1',
        'tenant-1',
        'user-1',
        undefined,
      );
    });

    // SECURITY (broken access control): a foreign-tenant id must NOT be deleted.
    // assertCanDelete resolves the row tenant-scoped → NotFoundException, which
    // propagates and the soft-delete never runs.
    it('does NOT delete a foreign-tenant id (authz rejects → no delete)', async () => {
      mockDeleteAuthz.assertCanDelete.mockRejectedValueOnce(
        new Error('Record not found'),
      );
      await expect(
        controller.syncRecordDelete(mockReq, {
          table: 'students',
          id: 'other-tenant-id',
        }),
      ).rejects.toThrow('Record not found');
      expect(mockHelper.deleteAtBase).not.toHaveBeenCalled();
    });

    // An unauthorized role / non-owner delete is rejected before the delete.
    it('does NOT delete when the role/ownership gate rejects', async () => {
      mockDeleteAuthz.assertCanDelete.mockRejectedValueOnce(
        new Error('Your role may not delete'),
      );
      await expect(
        controller.syncRecordDelete(mockReq, { table: 'classes', id: 'rec-1' }),
      ).rejects.toThrow('Your role may not delete');
      expect(mockHelper.deleteAtBase).not.toHaveBeenCalled();
    });

    it('should throw BadRequestException for disallowed table', async () => {
      await expect(
        controller.syncRecordDelete(mockReq, {
          table: 'payments',
          id: 'rec-1',
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw BadRequestException when tenant_id is missing', async () => {
      await expect(
        controller.syncRecordDelete(mockReqNoTenant, {
          table: 'grades',
          id: 'rec-1',
        }),
      ).rejects.toThrow(BadRequestException);
    });

    // audit #38: the controller must NOT swallow a delete failure into a
    // {success:false} 200 envelope (the Flutter queue treated that as success
    // and dropped the record). The error now propagates so the client gets a
    // real non-2xx status and can retry.
    it('propagates the error when delete throws (no silent swallow)', async () => {
      mockHelper.deleteAtBase.mockRejectedValue(new Error('Delete failed'));
      await expect(
        controller.syncRecordDelete(mockReq, { table: 'grades', id: 'rec-1' }),
      ).rejects.toThrow('Delete failed');
    });

    it('should soft-delete students', async () => {
      mockHelper.deleteAtBase.mockResolvedValue(undefined);
      expect(
        await controller.syncRecordDelete(mockReq, {
          table: 'students',
          id: 'id1',
        }),
      ).toEqual({ success: true });
    });

    it('should soft-delete classes', async () => {
      mockHelper.deleteAtBase.mockResolvedValue(undefined);
      expect(
        await controller.syncRecordDelete(mockReq, {
          table: 'classes',
          id: 'id1',
        }),
      ).toEqual({ success: true });
    });
  });

  it('primitive: BP-PORTAL-OFFLINE-BOUNDARY-AC-001: A portal workflow without a custody approval cannot persist business data', async () => {
    // Real gate, compiled FIRST_SCHOOL_PORTAL_V1 profile: no custody approval,
    // no admitted journey, no admitted native operation.
    admissionSpy.mockRestore();
    const deny = {
      status: 404,
      response: { code: 'RELEASE.OPERATION.DISABLED' },
    };
    // A record type inside the generated allowlist but not admitted is refused.
    await expect(
      controller.syncRecordCreate(mockReq, { table: 'attendance_records' }, {
        id: 'a1',
      } as never),
    ).rejects.toMatchObject(deny);
    await expect(
      controller.syncRecordUpdate(
        mockReq,
        { table: 'grades', id: 'g1' },
        {} as never,
      ),
    ).rejects.toMatchObject(deny);
    await expect(
      controller.syncRecordDelete(mockReq, { table: 'classes', id: 'c1' }),
    ).rejects.toMatchObject(deny);
    // A record type outside the generated allowlist (an arbitrary HTTP
    // replay target) is refused the same way and never reaches a handler.
    for (const table of [
      'messages',
      'payments',
      'http',
      '__proto__',
      'constructor',
    ]) {
      await expect(
        controller.syncRecordCreate(mockReq, { table }, {
          id: 'x',
        } as never),
      ).rejects.toMatchObject(deny);
    }
    expect(mockUpsert.upsert).not.toHaveBeenCalled();
    expect(mockDeleteAuthz.assertCanDelete).not.toHaveBeenCalled();
    expect(mockHelper.softDeleteSafe).not.toHaveBeenCalled();

    // Admitting attendance offline admits only that record type: the
    // projection or a client can never widen it to another table.
    const profile = {
      ...FIRST_SCHOOL_PORTAL_V1_OFFLINE_BOUNDARY,
      nativeOperations: [
        {
          catalogueOperationId: 'attendance.capture.commit',
          offline: true,
          effectfulProvider: false,
        },
      ],
    };
    expect(admission.syncReplayAdmitted('attendance_records', profile)).toBe(
      true,
    );
    expect(admission.syncReplayAdmitted('grades', profile)).toBe(false);
    expect(admission.syncReplayAdmitted('messages', profile)).toBe(false);
    expect(admission.syncReplayAdmitted('toString', profile)).toBe(false);
  });
});

describe('feature 25 native offline journeys anchors', () => {
  it('journey: BP-BLUEPRINT-0388-AC-001: Trigger an internal exception containing a provider token and private record identifier', () => {
    const token = ['sk', 'live', 'M1n2B3v4C5x6Z7a8'].join('_');
    const privateId = '7e6d5c4b-3a29-4817-8f6e-5d4c3b2a1908';
    const r = f25Filter(new Error(`provider ${token} rejected ${privateId}`));
    expect(r.status).toBe(500);
    expect(r.raw).not.toContain(token);
    expect(r.raw).not.toContain(privateId);
    expect(r.body.error.correlation_id).toEqual(expect.any(String));
    expect(r.body.error.code).toEqual(expect.any(String));
  });
  it('journey: BP-BLUEPRINT-0389-AC-001: Trigger validation, authentication, forbidden/non-disclosing lookup, conflict', () => {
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
