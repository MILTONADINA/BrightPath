import { OfflinePreloadService } from './offline-preload.service';
import {
  admittedBoundaryKeys,
  assertPreloadAdmitted,
} from './offline-boundaries.helper';
import {
  FIRST_SCHOOL_PORTAL_V1_OFFLINE_BOUNDARY,
  OfflineBoundaryProfile,
} from '../common/graph-offline-boundaries-policy.helper';
import {
  pwaCacheViolations,
  pwaPartitionViolations,
  pwaRegistrationAllowed,
  pwaReplayViolations,
} from '../common/graph-offline-boundaries-journeys.helper';
import { OFFLINE_RECOVERY_UNAVAILABLE } from '../common/graph-offline-recovery-policy-helper';
import type { OfflineRecoveryIssuance } from './offline-recovery-issuance.helper';

// Admitting stub for the pre-feature-28 bundle cases: the profile admission
// itself is proven against the real policy in the feature 28 cases below.
const STAMP = { profile_id: 'FIXTURE_PROFILE', profile_generation: 1 };
function admittingIssuance(): OfflineRecoveryIssuance {
  return {
    admit: jest.fn().mockResolvedValue({
      operation: 'offline.preload',
      stamp: STAMP,
      keys: [],
      organizationIds: ['school-a'],
    }),
    filterOperations: jest.fn().mockReturnValue(['offline.preload']),
    isCurrent: jest.fn().mockReturnValue(true),
    assertCurrent: jest.fn(),
  };
}

// FR-029: GET /offline/preload is refused by the release-profile gate before any
// read (see offline-fr029-unlisted-preload-refusal.spec.ts). These cases keep
// the gated legacy bundle logic covered, so the gate is opened here only.
jest.mock('./offline-preload-profile-gate.helper', () => ({
  assertOfflinePreloadBundleListed: jest.fn(),
}));

const D = new Date('2026-01-01T00:00:00.000Z');

describe('OfflinePreloadService', () => {
  let prisma: {
    profiles: { findUnique: jest.Mock };
    user_roles: { findMany: jest.Mock };
    students: { findMany: jest.Mock };
    classes: { findMany: jest.Mock };
    subjects: { findMany: jest.Mock };
    attendance_entries: { findMany: jest.Mock };
    messages: { findMany: jest.Mock };
  };
  let service: OfflinePreloadService;

  beforeEach(() => {
    prisma = {
      profiles: { findUnique: jest.fn() },
      user_roles: {
        findMany: jest
          .fn()
          .mockResolvedValue([
            { role: 'teacher', organization_id: 'school-a' },
          ]),
      },
      students: { findMany: jest.fn().mockResolvedValue([{ id: 's1' }]) },
      classes: { findMany: jest.fn().mockResolvedValue([{ id: 'c1' }]) },
      subjects: { findMany: jest.fn().mockResolvedValue([{ id: 'sub1' }]) },
      // Real attendance is attendance_entries joined to attendance_records
      // (date + class). The service flattens each into PreloadAttendance.
      attendance_entries: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'a1',
            student_id: 'stud1',
            status: 'present',
            updated_at: D,
            attendance_records: { class_id: 'c1', date: D },
          },
        ]),
      },
      messages: { findMany: jest.fn().mockResolvedValue([{ id: 'm1' }]) },
    };
    service = new OfflinePreloadService(prisma as never, admittingIssuance());
  });

  it('returns an empty bundle when the caller has no tenant', async () => {
    prisma.profiles.findUnique.mockResolvedValue(null);
    const out = await service.preload('user-1');
    expect(out).toEqual({
      dataset: expect.objectContaining({
        status: 'UNAVAILABLE',
        reasons: expect.arrayContaining(['NO_AUTHORIZED_SCOPE']),
      }),
      students: [],
      classes: [],
      subjects: [],
      attendance: [],
      messages: [],
      ...STAMP,
    });
    expect(prisma.students.findMany).not.toHaveBeenCalled();
    expect(prisma.attendance_entries.findMany).not.toHaveBeenCalled();
  });

  it('returns an empty bundle when the profile row exists but tenant_id is null', async () => {
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: null });
    const out = await service.preload('user-1');
    expect(out.students).toEqual([]);
    expect(prisma.classes.findMany).not.toHaveBeenCalled();
  });

  describe('with a tenant', () => {
    beforeEach(() => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
    });

    it('assembles the bundle from every collection', async () => {
      const out = await service.preload('user-1');
      expect(out).toEqual({
        dataset: expect.objectContaining({
          status: 'UNAVAILABLE',
          reasons: ['EXPIRY_POLICY_UNSET'],
        }),
        students: [{ id: 's1' }],
        classes: [{ id: 'c1' }],
        subjects: [{ id: 'sub1' }],
        attendance: [
          {
            id: 'a1',
            student_id: 'stud1',
            class_id: 'c1',
            date: D,
            status: 'present',
            updated_at: D,
          },
        ],
        messages: [{ id: 'm1' }],
        ...STAMP,
      });
    });

    it('tenant-scopes and excludes soft-deleted students, capped and ordered', async () => {
      await service.preload('user-1');
      const arg = prisma.students.findMany.mock.calls[0][0];
      expect(arg.where).toMatchObject({ tenant_id: 't1', deleted_at: null });
      expect(arg.where.organization_id).toEqual({ in: ['school-a'] });
      expect(arg.orderBy).toEqual({ updated_at: 'desc' });
      expect(arg.take).toBe(1000);
    });

    it('excludes another school from every organization-owned offline collection', async () => {
      const rows = [
        { id: 'school-a-row', organization_id: 'school-a' },
        { id: 'school-b-row', organization_id: 'school-b' },
      ];
      const filterFor = (where: any) => {
        const allowed = where.organization_id?.in;
        return allowed
          ? rows.filter((row) => allowed.includes(row.organization_id))
          : rows;
      };
      prisma.students.findMany.mockImplementationOnce(async ({ where }) =>
        filterFor(where),
      );
      prisma.classes.findMany.mockImplementationOnce(async ({ where }) =>
        filterFor(where),
      );
      prisma.attendance_entries.findMany.mockImplementationOnce(
        async ({ where }) =>
          filterFor(where.students).map((row) => ({
            id: `attendance-${row.id}`,
            student_id: row.id,
            status: 'present',
            updated_at: D,
            attendance_records: { class_id: row.id, date: D },
          })),
      );

      const out = await service.preload('user-1');

      expect(out.students.map((row) => row.id)).toEqual(['school-a-row']);
      expect(out.classes.map((row) => row.id)).toEqual(['school-a-row']);
      expect(out.attendance.map((row) => row.student_id)).toEqual([
        'school-a-row',
      ]);
    });

    it('tenant-scopes classes and subjects with caps', async () => {
      await service.preload('user-1');
      expect(prisma.classes.findMany.mock.calls[0][0].where).toEqual({
        tenant_id: 't1',
        organization_id: { in: ['school-a'] },
      });
      expect(prisma.classes.findMany.mock.calls[0][0].take).toBe(500);
      expect(prisma.subjects.findMany.mock.calls[0][0].where).toEqual({
        tenant_id: 't1',
      });
      expect(prisma.subjects.findMany.mock.calls[0][0].take).toBe(500);
    });

    it('date-windows attendance to the trailing 30 days, tenant-scoped', async () => {
      const before = Date.now();
      await service.preload('user-1');
      const arg = prisma.attendance_entries.findMany.mock.calls[0][0];
      expect(arg.where.tenant_id).toBe('t1');
      expect(arg.take).toBe(1000);
      // date-window is on the parent record's date now.
      expect(arg.where.students).toMatchObject({
        tenant_id: 't1',
        deleted_at: null,
      });
      expect(arg.where.attendance_records.classes).toMatchObject({
        tenant_id: 't1',
      });
      expect(arg.where.students.organization_id).toEqual({ in: ['school-a'] });
      expect(arg.where.attendance_records.classes.organization_id).toEqual({
        in: ['school-a'],
      });
      const since = (arg.where.attendance_records.date.gte as Date).getTime();
      const expected = before - 30 * 24 * 60 * 60 * 1000;
      // within a day's tolerance of the 30-day cutoff
      expect(Math.abs(since - expected)).toBeLessThan(
        24 * 60 * 60 * 1000 + 1000,
      );
    });

    it('scopes messages to the caller (party-only), newest-first with a cap', async () => {
      await service.preload('user-1');
      const arg = prisma.messages.findMany.mock.calls[0][0];
      // Only messages the caller sent or received — never tenant-wide leakage.
      expect(arg.where).toEqual({
        tenant_id: 't1',
        OR: [
          { sender_id: 'user-1' },
          {
            message_recipients: {
              some: { recipient_id: 'user-1', deleted_at: null },
            },
          },
        ],
      });
      expect(arg.orderBy).toEqual({ created_at: 'desc' });
      expect(arg.take).toBe(200);
    });

    it('reads tenant from the profiles row keyed by userId', async () => {
      await service.preload('user-42');
      expect(prisma.profiles.findUnique).toHaveBeenCalledWith({
        where: { id: 'user-42' },
        select: { tenant_id: true },
      });
    });

    it('turns a tenant-wide role row into the explicit admitted school list', async () => {
      prisma.user_roles.findMany.mockResolvedValueOnce([
        { role: 'teacher', organization_id: null },
      ]);

      await service.preload('user-1');

      expect(prisma.students.findMany.mock.calls[0][0].where).toEqual({
        tenant_id: 't1',
        deleted_at: null,
        organization_id: { in: ['school-a'] },
      });
      expect(prisma.classes.findMany.mock.calls[0][0].where).toEqual({
        tenant_id: 't1',
        organization_id: { in: ['school-a'] },
      });
    });

    it('drops a role-scoped school that the profile does not admit', async () => {
      prisma.user_roles.findMany.mockResolvedValueOnce([
        { role: 'teacher', organization_id: 'school-a' },
        { role: 'teacher', organization_id: 'school-b' },
      ]);

      await service.preload('user-1');

      expect(
        prisma.students.findMany.mock.calls[0][0].where.organization_id,
      ).toEqual({ in: ['school-a'] });
    });
  });

  describe('feature 28 profile admission', () => {
    it('denies preload under FIRST_SCHOOL_PORTAL_V1 before any domain read', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
      const defaultService = new OfflinePreloadService(prisma as never);
      const error = await defaultService.preload('user-1').then(
        () => null,
        (e: { code?: string; getStatus?: () => number }) => e,
      );
      expect(error?.code).toBe(OFFLINE_RECOVERY_UNAVAILABLE.code);
      expect(error?.getStatus?.()).toBe(OFFLINE_RECOVERY_UNAVAILABLE.status);
      expect(prisma.students.findMany).not.toHaveBeenCalled();
      expect(prisma.classes.findMany).not.toHaveBeenCalled();
      expect(prisma.subjects.findMany).not.toHaveBeenCalled();
      expect(prisma.attendance_entries.findMany).not.toHaveBeenCalled();
      expect(prisma.messages.findMany).not.toHaveBeenCalled();
    });
  });
});

describe('feature 27 FR-009/FR-010/FR-011: PWA preload retention boundary', () => {
  const journey = {
    journeyId: 'timetable.view',
    stores: ['bp-pwa-timetable-projection'],
    projectionTypes: ['timetable.week.projection'],
    intentTypes: ['timetable.view.ack'],
    cacheResources: ['/assets/timetable-3f9a1c2b.js'],
    retentionRule: 'until_profile_change',
    purgeRule: 'sign_out_or_revocation',
  };
  const admitted: OfflineBoundaryProfile = {
    ...FIRST_SCHOOL_PORTAL_V1_OFFLINE_BOUNDARY,
    profileId: 'TEST_PWA_ONE_JOURNEY',
    pwaMode: 'on',
    pwaJourneys: [journey],
  };

  it('primitive: BP-PWA-OFFLINE-BOUNDARY-AC-001: An admitted PWA journey retains only its approved IndexedDB projection/intent', () => {
    // FIRST_SCHOOL_PORTAL_V1: PWA mode off, so preload is refused with the
    // typed disabled code and the PWA surface admits no boundary key at all.
    let code: string | undefined;
    try {
      assertPreloadAdmitted(FIRST_SCHOOL_PORTAL_V1_OFFLINE_BOUNDARY);
    } catch (e) {
      code = (e as { response?: { code?: string } }).response?.code;
    }
    expect(code).toBe('RELEASE.OPERATION.DISABLED');
    expect(
      admittedBoundaryKeys('pwa', FIRST_SCHOOL_PORTAL_V1_OFFLINE_BOUNDARY).size,
    ).toBe(0);

    // A profile admitting exactly one journey with a declared projection/intent.
    expect(pwaRegistrationAllowed(admitted)).toBe(true);
    expect(pwaPartitionViolations(admitted.pwaJourneys)).toEqual([]);
    expect(() => assertPreloadAdmitted(admitted)).not.toThrow();
    expect([...admittedBoundaryKeys('pwa', admitted)]).toEqual([
      'timetable.view|*|*',
    ]);

    // The user earlier opened unrelated routes and a signed private file URL:
    // only the journey's declared resource survives the cache inventory.
    const signed =
      '/storage/v1/object/sign/reports/r1.pdf?token=abc&expires=1700000000';
    const evicted = pwaCacheViolations(
      [
        { url: '/assets/timetable-3f9a1c2b.js' },
        { url: '/portal/finance/invoices' },
        { url: '/api/v1/students?page=1' },
        { url: signed },
      ],
      admitted,
    ).map((e) => e.url);
    expect(evicted).toEqual([
      '/portal/finance/invoices',
      '/api/v1/students?page=1',
      signed,
    ]);

    // Replay holds only the journey's declared intent type; a generic write
    // or another journey's intent is rejected.
    const rejected = pwaReplayViolations(
      [
        { journeyId: 'timetable.view', intentType: 'timetable.view.ack' },
        { journeyId: 'timetable.view', intentType: 'http.post' },
        { journeyId: 'finance.pay', intentType: 'payment.initiate' },
      ],
      admitted,
    );
    expect(rejected).toEqual([
      { journeyId: 'timetable.view', intentType: 'http.post' },
      { journeyId: 'finance.pay', intentType: 'payment.initiate' },
    ]);

    // Turning PWA mode off evicts and refuses everything (FR-011).
    const off: OfflineBoundaryProfile = { ...admitted, pwaMode: 'off' };
    expect(
      pwaCacheViolations([{ url: '/assets/timetable-3f9a1c2b.js' }], off),
    ).toHaveLength(1);
    expect(
      pwaReplayViolations(
        [{ journeyId: 'timetable.view', intentType: 'timetable.view.ack' }],
        off,
      ),
    ).toHaveLength(1);
    expect(() => assertPreloadAdmitted(off)).toThrow();
  });
});
