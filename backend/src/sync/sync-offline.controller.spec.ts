import {
  filterException as f25Filter,
} from '../common/filters/error-envelope.fixture';
import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException } from '@nestjs/common';
import { SyncOfflineController } from './sync-offline.controller';
import { SyncHelperService } from './sync-helper.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import * as admission from './sync-offline-admission.helper';
import { FIRST_SCHOOL_PORTAL_V1_OFFLINE_BOUNDARY } from '../common/graph-offline-boundaries-policy.helper';
import { OfflineEnvelopeAdmissionHelper } from '../offline/offline-envelope-admission.helper';

describe('SyncOfflineController', () => {
  let admissionSpy: jest.SpyInstance;
  let controller: SyncOfflineController;

  const mockHelper = {
    queryTableSafe: jest.fn(),
    queryTombstonesSafe: jest.fn().mockResolvedValue([]),
  };

  // Staff (admin) caller — may read every allowed table including the
  // students roster and staff directory.
  const mockReq = {
    user: { sub: 'user-1', tenant_id: 'tenant-1' },
    userRoles: ['admin'],
  } as any;
  const mockReqNoTenant = {
    user: { sub: 'user-1', tenant_id: undefined },
    userRoles: ['admin'],
  } as any;
  // End-user callers — may pull classes/subjects but NOT the roster/directory.
  const mockReqStudent = {
    user: { sub: 'stu-1', tenant_id: 'tenant-1' },
    userRoles: ['student'],
  } as any;
  const mockReqParent = {
    user: { sub: 'par-1', tenant_id: 'tenant-1' },
    userRoles: ['parent'],
  } as any;
  // Teacher — may read students but NOT staff (staff is admin-only).
  const mockReqTeacher = {
    user: { sub: 'tch-1', tenant_id: 'tenant-1' },
    userRoles: ['teacher'],
  } as any;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [SyncOfflineController],
      providers: [
        { provide: SyncHelperService, useValue: mockHelper },
        // Feature 39 FR-001: these cases exercise pack assembly for an
        // ADMITTED envelope; the denial path is covered by
        // offline/offline-envelope-admission.fr-001.spec.ts.
        {
          provide: OfflineEnvelopeAdmissionHelper,
          useValue: { requireAdmitted: jest.fn().mockReturnValue({ journey_id: 'legacy.sync.offline_pack' }) },
        },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<SyncOfflineController>(SyncOfflineController);
    // Feature 27: the legacy behaviour cases below run as if the record type's
    // operation were admitted; the admission describe restores the real gate.
    admissionSpy = jest
      .spyOn(admission, 'assertSyncOfflinePackAdmitted')
      .mockImplementation(() => undefined);
  });

  afterEach(() => {
    jest.clearAllMocks();
    admissionSpy.mockRestore();
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('getOfflinePack', () => {
    it('should return data for allowed tables', async () => {
      mockHelper.queryTableSafe.mockResolvedValue([{ id: '1' }]);
      const data = { tables: ['students', 'classes'] };
      const result = await controller.getOfflinePack(mockReq, data as any);
      expect(result).toHaveProperty('data');
      expect(result).toHaveProperty('lastSync');
      expect(result.data.students).toEqual([{ id: '1' }]);
      expect(result.data.classes).toEqual([{ id: '1' }]);
    });

    // R44: an incremental pull (since set) must deliver tombstones — the ids
    // soft-deleted/deactivated since the device's last sync — so the device can
    // evict withdrawn students / deactivated classes it would otherwise keep
    // forever (the live-only pull never signals a deletion).
    it('delivers tombstones under `deletes` for an incremental pull', async () => {
      mockHelper.queryTableSafe.mockResolvedValue([{ id: 'live-1' }]);
      mockHelper.queryTombstonesSafe.mockImplementation((table: string) =>
        Promise.resolve(table === 'students' ? ['gone-1', 'gone-2'] : []),
      );
      const result: any = await controller.getOfflinePack(mockReq, {
        tables: ['students', 'classes'],
        since: new Date(Date.now() - 86400000).toISOString(),
      } as any);
      expect(result.deletes.students).toEqual(['gone-1', 'gone-2']);
      expect(result.deletes.classes).toBeUndefined(); // empty → omitted
      expect(mockHelper.queryTombstonesSafe).toHaveBeenCalled();
    });

    it('does NOT query tombstones on a full pull (no since)', async () => {
      mockHelper.queryTableSafe.mockResolvedValue([{ id: '1' }]);
      await controller.getOfflinePack(mockReq, {
        tables: ['students'],
      } as any);
      expect(mockHelper.queryTombstonesSafe).not.toHaveBeenCalled();
    });

    it('rewinds lastSync behind now by the overlap margin (no dropped edits)', async () => {
      // The cursor must be captured BEFORE the reads and rewound, so a write
      // committed during the read window (updated_at < now) is re-delivered next
      // pull instead of being skipped forever. lastSync must trail now by ~60s.
      mockHelper.queryTableSafe.mockResolvedValue([{ id: '1' }]);
      const before = Date.now();
      const result: any = await controller.getOfflinePack(mockReq, {
        tables: ['students'],
      } as any);
      const lag = before - new Date(result.lastSync).getTime();
      expect(lag).toBeGreaterThanOrEqual(59_000); // rewound ~60s, not "now"
      expect(lag).toBeLessThan(120_000); // and not absurdly far back
    });

    it('should skip tables not in allowed read list', async () => {
      mockHelper.queryTableSafe.mockResolvedValue([]);
      const data = { tables: ['students', 'payments'] };
      const result = await controller.getOfflinePack(mockReq, data as any);
      expect(result.data).not.toHaveProperty('payments');
    });

    it('should also skip attendance_records (not in read list)', async () => {
      const data = { tables: ['attendance_records'] };
      const result = await controller.getOfflinePack(mockReq, data as any);
      expect(result.data).not.toHaveProperty('attendance_records');
      expect(mockHelper.queryTableSafe).not.toHaveBeenCalled();
    });

    it('should throw BadRequestException when tenant_id is missing', async () => {
      const data = { tables: ['students'] };
      await expect(
        controller.getOfflinePack(mockReqNoTenant, data as any),
      ).rejects.toThrow(BadRequestException);
    });

    it('should pass since parameter for incremental sync', async () => {
      mockHelper.queryTableSafe.mockResolvedValue([]);
      const data = { tables: ['students'], since: '2026-01-01T00:00:00Z' };
      const result = await controller.getOfflinePack(mockReq, data as any);
      expect(result.data.students).toEqual([]);
      expect(mockHelper.queryTableSafe).toHaveBeenCalledWith(
        'students',
        'tenant-1',
        expect.any(Date),
      );
    });

    it('should pass null since when not provided', async () => {
      mockHelper.queryTableSafe.mockResolvedValue([]);
      const data = { tables: ['subjects'] };
      const result = await controller.getOfflinePack(mockReq, data as any);
      expect(result.data.subjects).toEqual([]);
      expect(mockHelper.queryTableSafe).toHaveBeenCalledWith(
        'subjects',
        'tenant-1',
        null,
      );
    });

    it('R6-23: must NOT mask a failed table as empty data + must NOT advance the cursor', async () => {
      mockHelper.queryTableSafe.mockRejectedValue(new Error('Query error'));
      const data = { tables: ['students'] };
      const result: any = await controller.getOfflinePack(mockReq, data as any);
      // Failed table is absent (not [] — that would be indistinguishable from
      // "tenant has no students" and would silently overwrite cached rows).
      expect(result.data).not.toHaveProperty('students');
      // Cursor must NOT advance on partial failure.
      expect(result).not.toHaveProperty('lastSync');
      // The failure must be surfaced to the client.
      expect(result.partial).toBe(true);
      expect(result.failedTables).toEqual(['students']);
    });

    it('R6-23: a mid-batch table failure does not poison the cursor for the whole pack', async () => {
      mockHelper.queryTableSafe
        .mockResolvedValueOnce([{ id: 's1' }]) // students ok
        .mockRejectedValueOnce(new Error('timeout')); // classes fails
      const data = { tables: ['students', 'classes'] };
      const result: any = await controller.getOfflinePack(mockReq, data as any);
      expect(result.data.students).toEqual([{ id: 's1' }]);
      expect(result.data).not.toHaveProperty('classes');
      expect(result).not.toHaveProperty('lastSync');
      expect(result.partial).toBe(true);
      expect(result.failedTables).toEqual(['classes']);
    });

    it('R6-23: advances the cursor only when every requested table succeeds', async () => {
      mockHelper.queryTableSafe.mockResolvedValue([{ id: '1' }]);
      const data = { tables: ['students', 'staff'] };
      const result: any = await controller.getOfflinePack(mockReq, data as any);
      expect(result).toHaveProperty('lastSync');
      expect(result).not.toHaveProperty('partial');
      expect(result).not.toHaveProperty('failedTables');
    });

    it('should handle staff table', async () => {
      mockHelper.queryTableSafe.mockResolvedValue([{ id: 'staff-1' }]);
      const data = { tables: ['staff'] };
      const result = await controller.getOfflinePack(mockReq, data as any);
      expect(result.data.staff).toEqual([{ id: 'staff-1' }]);
    });

    describe('sync-push-authz: roster tables gated to online list roles', () => {
      it('STUDENT pulling {students,staff} gets neither roster nor directory', async () => {
        mockHelper.queryTableSafe.mockResolvedValue([{ id: 'x' }]);
        const data = { tables: ['students', 'staff'] };
        const result = await controller.getOfflinePack(
          mockReqStudent,
          data as any,
        );
        expect(result.data).not.toHaveProperty('students');
        expect(result.data).not.toHaveProperty('staff');
        // The DB is never touched for a gated table.
        expect(mockHelper.queryTableSafe).not.toHaveBeenCalled();
      });

      it('STUDENT may still pull classes/subjects (timetable reference)', async () => {
        mockHelper.queryTableSafe.mockResolvedValue([{ id: 'c1' }]);
        const data = { tables: ['classes', 'subjects', 'students'] };
        const result = await controller.getOfflinePack(
          mockReqStudent,
          data as any,
        );
        expect(result.data.classes).toEqual([{ id: 'c1' }]);
        expect(result.data.subjects).toEqual([{ id: 'c1' }]);
        expect(result.data).not.toHaveProperty('students');
      });

      it('PARENT pulling {students,staff} gets neither roster nor directory', async () => {
        mockHelper.queryTableSafe.mockResolvedValue([{ id: 'x' }]);
        const data = { tables: ['students', 'staff'] };
        const result = await controller.getOfflinePack(
          mockReqParent,
          data as any,
        );
        expect(result.data).not.toHaveProperty('students');
        expect(result.data).not.toHaveProperty('staff');
        expect(mockHelper.queryTableSafe).not.toHaveBeenCalled();
      });

      it('TEACHER may read students but NOT the staff directory', async () => {
        mockHelper.queryTableSafe.mockResolvedValue([{ id: 's1' }]);
        const data = { tables: ['students', 'staff'] };
        const result = await controller.getOfflinePack(
          mockReqTeacher,
          data as any,
        );
        expect(result.data.students).toEqual([{ id: 's1' }]);
        expect(result.data).not.toHaveProperty('staff');
        expect(mockHelper.queryTableSafe).toHaveBeenCalledTimes(1);
        expect(mockHelper.queryTableSafe).toHaveBeenCalledWith(
          'students',
          'tenant-1',
          null,
        );
      });

      it('ADMIN may read both the roster and the staff directory', async () => {
        mockHelper.queryTableSafe.mockResolvedValue([{ id: 'a1' }]);
        const data = { tables: ['students', 'staff'] };
        const result = await controller.getOfflinePack(mockReq, data as any);
        expect(result.data.students).toEqual([{ id: 'a1' }]);
        expect(result.data.staff).toEqual([{ id: 'a1' }]);
      });

      it('falls back to no roster access when req.userRoles is absent', async () => {
        mockHelper.queryTableSafe.mockResolvedValue([{ id: 'x' }]);
        const reqNoRoles = {
          user: { sub: 'u', tenant_id: 'tenant-1' },
        } as any;
        const data = { tables: ['students', 'staff'] };
        const result = await controller.getOfflinePack(reqNoRoles, data as any);
        expect(result.data).not.toHaveProperty('students');
        expect(result.data).not.toHaveProperty('staff');
      });
    });
  });

  describe('feature 27 FR-010: offline pack admission', () => {
    beforeEach(() => admissionSpy.mockRestore());

    it('answers RELEASE.OPERATION.DISABLED before any read while no offline journey is admitted', async () => {
      await expect(
        controller.getOfflinePack(mockReq, { tables: ['students', 'classes'] } as any),
      ).rejects.toMatchObject({
        status: 404,
        response: { code: 'RELEASE.OPERATION.DISABLED' },
      });
      expect(mockHelper.queryTableSafe).not.toHaveBeenCalled();
      expect(mockHelper.queryTombstonesSafe).not.toHaveBeenCalled();
    });

    it('admits the pack only when a native offline operation or PWA journey is admitted', () => {
      const base = FIRST_SCHOOL_PORTAL_V1_OFFLINE_BOUNDARY;
      expect(() => admission.assertSyncOfflinePackAdmitted(base)).toThrow();
      expect(() =>
        admission.assertSyncOfflinePackAdmitted({
          ...base,
          nativeOperations: [
            { catalogueOperationId: 'attendance.capture.commit', offline: true, effectfulProvider: false },
          ],
        }),
      ).not.toThrow();
    });
  });
});

describe('feature 25 native offline journeys anchors', () => {
  it('primitive: BP-BLUEPRINT-0388-AC-001: Trigger an internal exception containing a provider token and private record identifier', () => {
    const token = ['sk', 'live', 'M1n2B3v4C5x6Z7a8'].join('_');
    const privateId = '7e6d5c4b-3a29-4817-8f6e-5d4c3b2a1908';
    const r = f25Filter(new Error(`provider ${token} rejected ${privateId}`));
    expect(r.status).toBe(500);
    expect(r.raw).not.toContain(token);
    expect(r.raw).not.toContain(privateId);
    expect(r.body.error.correlation_id).toEqual(expect.any(String));
    expect(r.body.error.code).toEqual(expect.any(String));
  });
});
