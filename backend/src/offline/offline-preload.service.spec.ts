import { OfflinePreloadService } from './offline-preload.service';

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
    service = new OfflinePreloadService(prisma as never);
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

    it('preserves the complete bundle predicates for a tenant-wide role row', async () => {
      prisma.user_roles.findMany.mockResolvedValueOnce([
        { role: 'teacher', organization_id: null },
      ]);

      await service.preload('user-1');

      expect(prisma.students.findMany.mock.calls[0][0].where).toEqual({
        tenant_id: 't1',
        deleted_at: null,
      });
      expect(prisma.classes.findMany.mock.calls[0][0].where).toEqual({
        tenant_id: 't1',
      });
      expect(
        prisma.attendance_entries.findMany.mock.calls[0][0].where.students,
      ).toEqual({ tenant_id: 't1', deleted_at: null });
    });
  });
});
