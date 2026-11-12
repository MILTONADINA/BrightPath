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
import {
  cleanupVerdict,
  oldRequestAfterCleanup,
} from '../common/graph-api-replay-policy-helper';
import {
  admittedWindow,
  codeOf,
  INTENT,
  KEY,
  pushThrough,
  ROUND_ID,
  SyncReplayFakeDb,
  syncInstance,
  syncPushRequest,
  TENANT,
} from './sync-replay.spec-helper';

describe('SyncController', () => {
  let admissionSpy: jest.SpyInstance;
  let controller: SyncController;

  const mockUpsert = {
    upsert: jest.fn(),
  };

  // BPB-API-REPLAY: the declared route writes through the intent transaction
  // the dispatch interceptor sets; these unit cases stand in an opaque one.
  const mockReq = {
    user: { sub: 'user-1', tenant_id: 'tenant-1' },
    userRoles: ['teacher'],
    apiReplayTx: {},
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
        expect.anything(),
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
        expect.anything(),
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

  // ── BPB-API-REPLAY (feature 56) — the declared replay contract ────────

  describe('replay contract (BPB-API-REPLAY)', () => {
    it('refuses a declared push that did not come through the replay dispatch (fail closed)', async () => {
      const req = { ...mockReq, apiReplayTx: undefined };
      await expect(
        controller.syncTable(req, 'security_rounds', { id: 'r' } as any),
      ).rejects.toMatchObject({
        code: ErrorCode.IDEMPOTENCY_STORAGE_UNAVAILABLE,
      });
      expect(mockUpsert.upsert).not.toHaveBeenCalled();
    });

    it('refuses an undeclared table before any write (deny by default)', async () => {
      const db = new SyncReplayFakeDb();
      const instance = syncInstance(db);
      for (const table of ['attendance_records', 'grades', 'students']) {
        expect(
          await codeOf(pushThrough(instance, syncPushRequest({ table }))),
        ).toBe(ErrorCode.IDEMPOTENCY_KEY_UNSUPPORTED);
      }
      expect(instance.handlerCalls.count).toBe(0);
      expect(db.keys.size).toBe(0);
    });

    it('refuses a push without a client-minted intent_id before any write', async () => {
      const db = new SyncReplayFakeDb();
      const instance = syncInstance(db);
      const req = syncPushRequest();
      delete (req.body as Record<string, unknown>).intent_id;
      expect(await codeOf(pushThrough(instance, req))).toBe(
        ErrorCode.IDEMPOTENCY_KEY_UNSUPPORTED,
      );
      expect(db.roundCreates).toBe(0);
    });

    it('BPB-API-REPLAY journey BP-BLUEPRINT-0391-AC-001 two instances racing the same intent through the sync endpoint observe one durable result', async () => {
      const db = new SyncReplayFakeDb();
      const first = syncInstance(db);
      const second = syncInstance(db);

      const [a, b] = await Promise.all([
        pushThrough(first, syncPushRequest()),
        pushThrough(second, syncPushRequest()),
      ]);

      // One durable effect; both callers observe the same committed result.
      expect(db.roundCreates).toBe(1);
      expect(a.body).toEqual(b.body);
      expect(a.body).toMatchObject({ id: ROUND_ID, created: true });
      expect([a.replayHeader, b.replayHeader].sort()).toEqual([false, true]);
      expect(first.handlerCalls.count + second.handlerCalls.count).toBe(1);

      // The same key with a different semantic request is a typed conflict
      // with no effect, on either instance.
      const different = syncPushRequest({ body: { checkpoint: 'Back gate' } });
      expect(await codeOf(pushThrough(second, different))).toBe(
        ErrorCode.IDEMPOTENCY_KEY_CONFLICT,
      );
      expect(db.roundCreates).toBe(1);
      expect(db.rounds.get(ROUND_ID)).toMatchObject({
        checkpoint: 'Main gate',
      });
    });

    it('BPB-API-REPLAY journey BP-BLUEPRINT-0391-FRESH002-AC-003 an old request replayed after permitted cleanup cannot silently create a new effect', async () => {
      const db = new SyncReplayFakeDb();
      const instance = syncInstance(db);
      const original = await pushThrough(instance, syncPushRequest());
      expect(original.body).toMatchObject({ id: ROUND_ID, created: true });

      // Cleanup is refused at and before retain_until, allowed only after it.
      const row = db.keys.values().next().value as unknown as {
        retain_until: Date;
        state: string;
      };
      expect(row.state).toBe('COMPLETED');
      expect(
        cleanupVerdict(
          admittedWindow,
          { ...row, state: 'COMPLETED' },
          row.retain_until,
        ),
      ).toMatchObject({ allowed: false });
      const after = new Date(row.retain_until.getTime() + 1);
      expect(
        cleanupVerdict(admittedWindow, { ...row, state: 'COMPLETED' }, after),
      ).toEqual({ allowed: true });
      expect(
        oldRequestAfterCleanup(admittedWindow.retentionMs + 1, admittedWindow),
      ).toBe('REFUSE_STALE');

      // Permitted cleanup reaps the identity; the business row stays.
      db.reapIdentity(TENANT, KEY);

      // The old request arrives again with its original key and intent.
      const replay = await pushThrough(
        instance,
        syncPushRequest({ key: KEY, intentId: INTENT }),
      );

      // The client UUID backstop turns it into the existing result: no second
      // round, no stale field re-applied, reported as not created.
      expect(db.roundCreates).toBe(1);
      expect(db.rounds.size).toBe(1);
      expect(replay.body).toMatchObject({ id: ROUND_ID, created: false });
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
