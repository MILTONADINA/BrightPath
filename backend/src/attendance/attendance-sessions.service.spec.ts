import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AttendanceSessionsService } from './attendance-sessions.service';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { captureGrantStore } from './attendance-capture-grant.spec-helper';
import { staffedAt } from '../teacher/teaching-assignee.spec-helper';

const knownRequestError = (code: string) =>
  new Prisma.PrismaClientKnownRequestError(code, {
    code,
    clientVersion: 'test',
  });

describe('AttendanceSessionsService', () => {
  let service: AttendanceSessionsService;

  const prisma = staffedAt(
    {
      // FR-002: callers hold the capture grant in the classes' school.
      ...captureGrantStore([{ organizationId: 'org-s' }]),
      profiles: {
        findUnique: jest.fn(),
        findMany: jest.fn(),
      },
      attendance_records: {
        findMany: jest.fn(),
        findFirst: jest.fn(),
        count: jest.fn().mockResolvedValue(0),
        create: jest.fn(),
      },
      attendance_entries: {
        findMany: jest.fn().mockResolvedValue([]),
        groupBy: jest.fn(),
      },
      class_sections: {
        findFirst: jest.fn(),
        findMany: jest.fn(),
      },
      class_subjects: {
        findFirst: jest.fn(),
      },
      staff: {
        findFirst: jest.fn(),
      },
      classes: {
        findFirst: jest.fn(),
      },
      user_roles: {
        findMany: jest.fn(),
      },
      // R113-37 (completion): createSession now rejects a day that is future on
      // the TENANT's calendar (assertNotFutureTenantDay → resolveTenantLocalDate),
      // so the tenant's IANA zone has to resolve on every create.
      tenants: {
        findUnique: jest.fn(),
      },
    },
    'org-s',
  );

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AttendanceSessionsService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(AttendanceSessionsService);
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 'tenant-1' });
    prisma.profiles.findMany.mockResolvedValue([]);
    prisma.attendance_records.findFirst.mockResolvedValue(null);
    prisma.staff.findFirst.mockResolvedValue(null);
    prisma.class_sections.findMany.mockResolvedValue([
      { id: 'sec-1', class_teacher_id: 'user-1' },
    ]);
    prisma.class_subjects.findFirst.mockResolvedValue(null);
    prisma.user_roles.findMany.mockResolvedValue([
      { role: 'admin', organization_id: null },
      { role: 'teacher', organization_id: null },
      { role: 'hod', organization_id: null },
    ]);
    // EAT is the schema default for organizations/tenants.timezone.
    prisma.tenants.findUnique.mockResolvedValue({ timezone: 'Africa/Nairobi' });
  });

  afterEach(() => jest.clearAllMocks());

  describe('listSessions', () => {
    it('maps tenant-scoped attendance_records into the session shape', async () => {
      prisma.attendance_records.findMany.mockResolvedValue([
        {
          id: 'rec-1',
          date: new Date('2026-03-20T00:00:00Z'),
          created_at: new Date('2026-03-20T08:00:00Z'),
          marked_by: 'teacher-1',
          classes: { id: 'class-1', name: 'Grade 5A' },
          attendance_entries: [
            { status: 'present' },
            { status: 'absent' },
            { status: 'present' },
          ],
        },
      ]);
      prisma.profiles.findMany.mockResolvedValue([
        { id: 'teacher-1', full_name: 'Ada Lovelace' },
      ]);
      prisma.attendance_records.count.mockResolvedValue(1);

      const result = await service.listSessions('user-1', 10);

      expect(prisma.attendance_records.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ tenant_id: 'tenant-1' }),
          take: 11,
          orderBy: [{ date: 'desc' }, { id: 'desc' }],
        }),
      );
      expect(prisma.profiles.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            id: { in: ['teacher-1'] },
            tenant_id: 'tenant-1',
          },
        }),
      );
      expect(result).toEqual({
        data: [
          {
            id: 'rec-1',
            date: '2026-03-20T00:00:00.000Z',
            session_type: null,
            created_at: '2026-03-20T08:00:00.000Z',
            class_sections: { id: 'class-1', name: 'Grade 5A' },
            courses: null,
            profiles: { full_name: 'Ada Lovelace' },
            attendance_records: [
              { status: 'present' },
              { status: 'absent' },
              { status: 'present' },
            ],
          },
        ],
        meta: { total: 1, limit: 10, hasMore: false, nextCursor: null },
      });
    });

    it('clamps limit to [1,100] and tolerates a missing class/profile', async () => {
      prisma.attendance_records.findMany.mockResolvedValue([
        {
          id: 'rec-2',
          date: new Date('2026-03-21T00:00:00Z'),
          created_at: new Date('2026-03-21T08:00:00Z'),
          marked_by: 'teacher-x',
          classes: null,
          attendance_entries: [],
        },
      ]);

      const result = await service.listSessions('user-1', 9999);
      expect(prisma.attendance_records.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ take: 101 }),
      );
      expect(result.data[0].class_sections).toBeNull();
      expect(result.data[0].profiles).toEqual({ full_name: null });
    });

    it('rejects a user with no tenant', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: null });
      await expect(service.listSessions('user-1', 10)).rejects.toThrow(
        ForbiddenException,
      );
    });

    it('returns an empty page and skips the marker lookup when the tenant has no sessions', async () => {
      prisma.attendance_records.findMany.mockResolvedValue([]);

      const result = await service.listSessions('user-1');

      expect(result).toMatchObject({
        data: [],
        meta: { hasMore: false, nextCursor: null },
      });
      // Default page size when the caller omits `limit` (one extra row probes
      // for another page).
      expect(prisma.attendance_records.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ tenant_id: 'tenant-1' }),
          take: 21,
        }),
      );
      // An empty marker set must short-circuit: no profiles round-trip, and in
      // particular no unscoped `id: { in: [] }` query.
      expect(prisma.profiles.findMany).not.toHaveBeenCalled();
    });
  });

  describe('createSession', () => {
    // C10: the new row's status must come from the shared record-status
    // vocabulary, not from the database default.
    it('writes the draft record status explicitly', async () => {
      prisma.class_sections.findFirst.mockResolvedValue({
        id: 'sec-1',
        name: 'Stream A',
        class_id: 'class-1',
      });
      prisma.classes.findFirst.mockResolvedValue({
        id: 'class-1',
        organization_id: 'org-s',
      });
      prisma.attendance_records.create.mockResolvedValue({
        id: 'rec-new',
        date: new Date('2026-03-20T00:00:00Z'),
        created_at: new Date('2026-03-20T08:00:00Z'),
        marked_by: 'admin-a',
        status: 'draft',
      });

      // FR-002: the admin also teaches the class (no label bypass).
      prisma.class_subjects.findFirst.mockResolvedValue({ id: 'cs-admin' });
      await service.createSession('admin-a', 'sec-1', '2026-03-20', ['admin']);

      expect(prisma.attendance_records.create).toHaveBeenCalledWith({
        data: expect.objectContaining({ status: 'draft' }),
      });
    });

    /**
     * R113-37 (completion): the tenant-calendar day guard was originally wired
     * into the BULK mark path only, leaving POST /attendance/sessions bounded by
     * @IsReasonableDate alone. That validator was deliberately widened to
     * UTC-today + 1 so a UTC+ tenant's legitimate local "today" is no longer
     * 400'd (a 400 is not a connectivity error, so the Flutter client DROPPED
     * those marks instead of queueing them) — which means the DTO by itself now
     * admits a genuinely future day here. A session IS the attendance_records
     * row every entry hangs off, so an unguarded future session is exactly how
     * attendance for a class that has not met yet gets created.
     */
    describe('tenant-calendar day guard', () => {
      beforeEach(() => {
        // 22:00 UTC on the 20th is already 01:00 on the 21st in Nairobi
        // (UTC+3): the tenant's school day is 2026-03-21 while UTC-today is
        // still 2026-03-20.
        jest.useFakeTimers().setSystemTime(new Date('2026-03-20T22:00:00Z'));
      });
      afterEach(() => jest.useRealTimers());

      it("accepts the tenant's local today even though it is TOMORROW in UTC", async () => {
        // Sanity-anchor the fixture: the submitted day really is ahead of
        // UTC-today, so this test is meaningless if the clock stops being faked.
        expect(new Date().toISOString().slice(0, 10)).toBe('2026-03-20');
        prisma.class_sections.findFirst.mockResolvedValue({
          id: 'sec-1',
          name: 'Stream A',
          class_id: 'class-1',
        });
        prisma.classes.findFirst.mockResolvedValue({
          id: 'class-1',
          organization_id: 'org-s',
        });
        prisma.attendance_records.create.mockResolvedValue({
          id: 'rec-tenant-today',
          date: new Date('2026-03-21T00:00:00Z'),
          created_at: new Date('2026-03-21T01:00:00Z'),
        });

        // FR-002: the admin also teaches the class (no label bypass).
        prisma.class_subjects.findFirst.mockResolvedValue({ id: 'cs-admin' });
        const result = await service.createSession(
          'admin-a',
          'sec-1',
          '2026-03-21',
          ['admin'],
        );

        expect(result.id).toBe('rec-tenant-today');
        const created = prisma.attendance_records.create.mock.calls[0][0].data;
        expect((created.date as Date).toISOString()).toBe(
          '2026-03-21T00:00:00.000Z',
        );
        // The TENANT's zone is what was consulted — not the (UTC) server's.
        expect(prisma.tenants.findUnique).toHaveBeenCalledWith({
          where: { id: 'tenant-1' },
          select: { timezone: true },
        });
      });

      it("rejects the day after the tenant's own today with the bulk path's 400", async () => {
        prisma.class_sections.findFirst.mockResolvedValue({
          id: 'sec-1',
          name: 'Stream A',
          class_id: 'class-1',
        });
        prisma.classes.findFirst.mockResolvedValue({
          id: 'class-1',
          organization_id: 'org-s',
        });

        const error = await service
          .createSession('admin-a', 'sec-1', '2026-03-22', ['admin'])
          .catch((e: DomainException) => e);

        expect(error).toBeInstanceOf(DomainException);
        expect((error as DomainException).code).toBe(
          ErrorCode.ATTENDANCE_DATE_INVALID,
        );
        expect((error as DomainException).getStatus()).toBe(400);
        expect((error as DomainException).message).toBe(
          'Attendance cannot be marked for a future date',
        );
        expect((error as DomainException).details).toEqual({
          date: '2026-03-22',
          tenantToday: '2026-03-21',
        });

        // The guard sits immediately after tenant resolution: the section is
        // never resolved, authz never runs, and neither the idempotency read nor
        // the insert happens.
        expect(prisma.class_sections.findFirst).not.toHaveBeenCalled();
        expect(prisma.attendance_records.findFirst).not.toHaveBeenCalled();
        expect(prisma.attendance_records.create).not.toHaveBeenCalled();
      });
    });

    it('rejects an unrelated plain teacher before reading or creating a session', async () => {
      prisma.class_sections.findFirst.mockResolvedValue({
        id: 'sec-victim',
        name: 'Victim Stream',
        class_id: 'class-victim',
      });
      prisma.classes.findFirst.mockResolvedValue({
        id: 'class-victim',
        organization_id: 'org-s',
      });
      prisma.class_sections.findMany.mockResolvedValue([
        { id: 'sec-victim', class_teacher_id: 'teacher-b' },
      ]);
      prisma.attendance_records.create.mockResolvedValue({
        id: 'attacker-session',
        date: new Date('2026-03-20T00:00:00Z'),
        created_at: new Date('2026-03-20T08:00:00Z'),
      });

      await expect(
        service.createSession('teacher-a', 'sec-victim', '2026-03-20', [
          'teacher',
        ]),
      ).rejects.toBeInstanceOf(ForbiddenException);

      expect(prisma.attendance_records.findFirst).toHaveBeenCalledTimes(0);
      expect(prisma.attendance_records.create).toHaveBeenCalledTimes(0);
    });

    it('preserves session creation by the section homeroom teacher', async () => {
      prisma.class_sections.findFirst.mockResolvedValue({
        id: 'sec-home',
        name: 'Home Stream',
        class_id: 'class-home',
      });
      prisma.staff.findFirst.mockResolvedValue({ id: 'staff-home-tag' });
      prisma.classes.findFirst.mockResolvedValue({
        id: 'class-home',
        class_teacher_id: 'staff-home-tag',
        organization_id: 'org-s',
      });
      prisma.class_sections.findMany.mockResolvedValue([
        { id: 'sec-home', class_teacher_id: 'staff-home-tag' },
      ]);
      prisma.attendance_records.create.mockResolvedValue({
        id: 'session-home',
        date: new Date('2026-03-20T00:00:00Z'),
        created_at: new Date('2026-03-20T08:00:00Z'),
      });

      const result = await service.createSession(
        'teacher-home',
        'sec-home',
        '2026-03-20',
        ['teacher'],
      );

      expect(result.id).toBe('session-home');
      expect(prisma.attendance_records.create).toHaveBeenCalledTimes(1);
      expect(
        prisma.attendance_records.create.mock.calls[0][0].data,
      ).toMatchObject({ class_id: 'class-home', marked_by: 'teacher-home' });
    });

    it('preserves session creation by a subject-assigned teacher', async () => {
      prisma.class_sections.findFirst.mockResolvedValue({
        id: 'sec-subject',
        name: 'Subject Stream',
        class_id: 'class-subject',
      });
      prisma.classes.findFirst.mockResolvedValue({
        id: 'class-subject',
        organization_id: 'org-s',
      });
      prisma.class_sections.findMany.mockResolvedValue([
        { id: 'sec-subject', class_teacher_id: 'teacher-home' },
      ]);
      prisma.class_subjects.findFirst.mockResolvedValue({
        id: 'subject-assignment-for-teacher-a',
      });
      prisma.attendance_records.create.mockResolvedValue({
        id: 'session-subject',
        date: new Date('2026-03-20T00:00:00Z'),
        created_at: new Date('2026-03-20T08:00:00Z'),
      });

      const result = await service.createSession(
        'teacher-a',
        'sec-subject',
        '2026-03-20',
        ['teacher'],
      );

      expect(result.id).toBe('session-subject');
      expect(prisma.class_subjects.findFirst).toHaveBeenCalledWith({
        where: {
          tenant_id: 'tenant-1',
          teacher_id: 'teacher-a',
          class_sections: {
            class_id: 'class-subject',
            tenant_id: 'tenant-1',
          },
          AND: [
            {
              class_sections: {
                OR: [
                  { classes: { organization_id: { in: ['org-s'] } } },
                  { programs: { organization_id: { in: ['org-s'] } } },
                ],
              },
            },
          ],
          OR: [
            { effective_to: null },
            { effective_to: { gte: expect.any(Date) } },
          ],
        },
        select: { id: true },
      });
      expect(prisma.attendance_records.create).toHaveBeenCalledTimes(1);
    });

    it('FR-002: an admin creates a session only for a class they teach (no tenant-wide label bypass)', async () => {
      prisma.class_sections.findFirst.mockResolvedValue({
        id: 'sec-admin',
        name: 'Admin Stream',
        class_id: 'class-admin',
      });
      prisma.classes.findFirst.mockResolvedValue({
        id: 'class-admin',
        organization_id: 'org-s',
      });
      prisma.attendance_records.create.mockResolvedValue({
        id: 'session-admin',
        date: new Date('2026-03-20T00:00:00Z'),
        created_at: new Date('2026-03-20T08:00:00Z'),
      });

      // FR-002: the admin row no longer creates a session tenant-wide by its
      // label: unassigned, it is refused before any write...
      await expect(
        service.createSession('admin-a', 'sec-admin', '2026-03-20', ['admin']),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(prisma.class_subjects.findFirst).toHaveBeenCalledTimes(1);
      expect(prisma.attendance_records.create).toHaveBeenCalledTimes(0);
      // ...and assigned to the class (holding the capture grant), it creates.
      prisma.class_subjects.findFirst.mockResolvedValue({ id: 'cs-admin' });
      const result = await service.createSession(
        'admin-a',
        'sec-admin',
        '2026-03-20',
        ['admin'],
      );

      expect(result.id).toBe('session-admin');
      expect(prisma.attendance_records.create).toHaveBeenCalledTimes(1);
    });

    it('resolves the section to its classes.id and stamps tenant + marker', async () => {
      prisma.class_sections.findFirst.mockResolvedValue({
        id: 'sec-1',
        name: 'Stream A',
        class_id: 'class-1',
      });
      prisma.classes.findFirst.mockResolvedValue({
        id: 'class-1',
        organization_id: 'org-s',
      });
      prisma.class_subjects.findFirst.mockResolvedValue({
        id: 'subject-assignment-preservation-tag',
      });
      prisma.attendance_records.create.mockResolvedValue({
        id: 'rec-new',
        date: new Date('2026-03-20T00:00:00Z'),
        created_at: new Date('2026-03-20T08:00:00Z'),
      });
      prisma.profiles.findMany.mockResolvedValue([
        { id: 'user-1', full_name: 'Marker' },
      ]);

      const result = await service.createSession(
        'user-1',
        'sec-1',
        '2026-03-20',
      );

      expect(prisma.attendance_records.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          class_id: 'class-1',
          tenant_id: 'tenant-1',
          marked_by: 'user-1',
        }),
      });
      const created = prisma.attendance_records.create.mock.calls[0][0].data;
      expect((created.date as Date).toISOString()).toBe(
        '2026-03-20T00:00:00.000Z',
      );
      expect(result).toMatchObject({
        id: 'rec-new',
        class_sections: { id: 'sec-1', name: 'Stream A' },
        profiles: { full_name: 'Marker' },
        attendance_records: [],
      });
    });

    it('is idempotent: returns the existing session on a re-submit instead of a duplicate create', async () => {
      prisma.class_sections.findFirst.mockResolvedValue({
        id: 'sec-1',
        name: 'Stream A',
        class_id: 'class-1',
      });
      prisma.classes.findFirst.mockResolvedValue({
        id: 'class-1',
        organization_id: 'org-s',
      });
      prisma.class_subjects.findFirst.mockResolvedValue({
        id: 'subject-assignment-preservation-tag',
      });
      prisma.attendance_records.findFirst.mockResolvedValue({
        id: 'rec-existing',
        date: new Date('2026-03-20T00:00:00Z'),
        created_at: new Date('2026-03-20T07:00:00Z'),
        marked_by: 'teacher-1',
        attendance_entries: [{ status: 'present' }, { status: 'absent' }],
      });
      prisma.profiles.findMany.mockResolvedValue([
        { id: 'teacher-1', full_name: 'Ada Lovelace' },
      ]);

      const result = await service.createSession(
        'user-1',
        'sec-1',
        '2026-03-20',
      );

      expect(prisma.attendance_records.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            tenant_id: 'tenant-1',
            // FR-016: the class's school leaf, now that the fixture has one.
            organization_id: 'org-s',
            class_id: 'class-1',
            date: new Date('2026-03-20T00:00:00Z'),
          },
        }),
      );
      expect(prisma.attendance_records.create).not.toHaveBeenCalled();
      expect(result).toMatchObject({
        id: 'rec-existing',
        class_sections: { id: 'sec-1', name: 'Stream A' },
        profiles: { full_name: 'Ada Lovelace' },
        attendance_records: [{ status: 'present' }, { status: 'absent' }],
      });
    });

    it('rejects a class section outside the caller tenant', async () => {
      prisma.class_sections.findFirst.mockResolvedValue(null);
      await expect(
        service.createSession('user-1', 'sec-x', '2026-03-20'),
      ).rejects.toThrow(ForbiddenException);
      expect(prisma.attendance_records.create).not.toHaveBeenCalled();
    });

    it('falls back to the section id when class_id is null and guards it', async () => {
      prisma.class_sections.findFirst.mockResolvedValue({
        id: 'sec-2',
        name: 'Standalone',
        class_id: null,
      });
      prisma.classes.findFirst.mockResolvedValue(null); // not a real class
      await expect(
        service.createSession('user-1', 'sec-2', '2026-03-20'),
      ).rejects.toThrow(NotFoundException);
    });

    describe('concurrent double-submit (offline-sync retry)', () => {
      const arrangeRace = () => {
        prisma.class_sections.findFirst.mockResolvedValue({
          id: 'sec-race',
          name: 'Race Stream',
          class_id: 'class-race',
        });
        prisma.classes.findFirst.mockResolvedValue({
          id: 'class-race',
          organization_id: 'org-s',
        });
        // FR-002: the admin also teaches the class (no label bypass).
        prisma.class_subjects.findFirst.mockResolvedValue({ id: 'cs-admin' });
      };

      it('returns the winning session on a P2002 instead of surfacing a 500', async () => {
        arrangeRace();
        // Both requests miss the pre-read; the unique (tenant,class,date) index
        // rejects the loser's insert, which must re-read rather than blow up.
        prisma.attendance_records.findFirst
          .mockReset()
          .mockResolvedValueOnce(null)
          .mockResolvedValueOnce({
            id: 'winner-session',
            date: new Date('2026-03-20T00:00:00Z'),
            created_at: new Date('2026-03-20T08:00:00Z'),
            marked_by: 'other-teacher',
            attendance_entries: [{ status: 'present' }, { status: 'late' }],
          });
        prisma.attendance_records.create.mockRejectedValueOnce(
          knownRequestError('P2002'),
        );

        const result = await service.createSession(
          'admin-a',
          'sec-race',
          '2026-03-20',
          ['admin'],
        );

        expect(result).toEqual({
          id: 'winner-session',
          date: '2026-03-20T00:00:00.000Z',
          session_type: null,
          created_at: '2026-03-20T08:00:00.000Z',
          class_sections: { id: 'sec-race', name: 'Race Stream' },
          courses: null,
          // The winner's marker profile is absent from this page of profiles,
          // which must degrade to null rather than throw.
          profiles: { full_name: null },
          attendance_records: [{ status: 'present' }, { status: 'late' }],
        });
        // Exactly one insert attempt, then one re-read — never a second insert.
        expect(prisma.attendance_records.create).toHaveBeenCalledTimes(1);
        expect(prisma.attendance_records.findFirst).toHaveBeenCalledTimes(2);
      });

      it('rethrows the P2002 when the re-read still finds no session for the day', async () => {
        arrangeRace();
        const p2002 = knownRequestError('P2002');
        prisma.attendance_records.create.mockRejectedValueOnce(p2002);

        // A unique violation on some OTHER constraint must not be swallowed as
        // an idempotent success — the caller has to see the failure.
        await expect(
          service.createSession('admin-a', 'sec-race', '2026-03-20', ['admin']),
        ).rejects.toBe(p2002);
        expect(prisma.attendance_records.findFirst).toHaveBeenCalledTimes(2);
      });

      it('rethrows a non-P2002 database error without a second read', async () => {
        arrangeRace();
        const p2003 = knownRequestError('P2003');
        prisma.attendance_records.create.mockRejectedValueOnce(p2003);

        await expect(
          service.createSession('admin-a', 'sec-race', '2026-03-20', ['admin']),
        ).rejects.toBe(p2003);
        expect(prisma.attendance_records.findFirst).toHaveBeenCalledTimes(1);
      });
    });
  });

  describe('weeklySummary', () => {
    it('INV-TIME-001 uses an exact tenant-local seven-day @db.Date window', async () => {
      prisma.attendance_entries.groupBy.mockResolvedValue([]);
      // Nairobi is already Aug 11 while server UTC is still Aug 10. A seven-day
      // inclusive range is Aug 5..11, not the old UTC-derived Aug 3..10.
      jest.useFakeTimers().setSystemTime(new Date('2026-08-10T21:30:00.000Z'));
      prisma.tenants.findUnique.mockResolvedValueOnce({
        timezone: 'Africa/Nairobi',
      });
      try {
        await service.weeklySummary('user-1');

        const date =
          prisma.attendance_entries.groupBy.mock.calls[0][0].where
            .attendance_records.date;
        expect(date.gte.toISOString()).toBe('2026-08-05T00:00:00.000Z');
        expect(date.lte.toISOString()).toBe('2026-08-11T00:00:00.000Z');
      } finally {
        jest.useRealTimers();
      }
    });

    it('aggregates the last 7 days of entries into AttendanceSummaryData', async () => {
      prisma.attendance_entries.groupBy.mockResolvedValue([
        { status: 'present', _count: { status: 8 } },
        { status: 'absent', _count: { status: 1 } },
        { status: 'late', _count: { status: 1 } },
      ]);

      const result = await service.weeklySummary('user-1');

      expect(prisma.attendance_entries.groupBy).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ tenant_id: 'tenant-1' }),
        }),
      );
      expect(result).toEqual({
        totalRecords: 10,
        totalPresent: 8,
        totalAbsent: 1,
        totalLate: 1,
        attendanceRate: 80,
      });
    });

    it('counts a status outside present/absent/late in the total only', async () => {
      prisma.attendance_entries.groupBy.mockResolvedValue([
        { status: 'present', _count: { status: 2 } },
        { status: 'excused', _count: { status: 2 } },
      ]);

      const result = await service.weeklySummary('user-1');

      // `excused` is neither present nor an absence for the rate: it inflates
      // the denominator only, so the rate is 2/4 and not 2/2.
      expect(result).toEqual({
        totalRecords: 4,
        totalPresent: 2,
        totalAbsent: 0,
        totalLate: 0,
        attendanceRate: 50,
      });
    });

    it('returns a 0 rate when there are no entries', async () => {
      prisma.attendance_entries.groupBy.mockResolvedValue([]);
      const result = await service.weeklySummary('user-1');
      expect(result).toEqual({
        totalRecords: 0,
        totalPresent: 0,
        totalAbsent: 0,
        totalLate: 0,
        attendanceRate: 0,
      });
    });
  });
});
