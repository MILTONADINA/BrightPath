// PENDING-MIGRATION-COVERAGE: transport_trip_assignments @ 20261020000100_bpa_transport.sql
import { ConflictException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { PrismaService } from '../prisma/prisma.service';
import {
  SyncHelperService,
  ALLOWED_SYNC_TABLES,
  SyncableTable,
} from './sync-helper.service';

const TENANT_WIDE = { tenantWide: true, organizationIds: [] };

describe('SyncHelperService [PENDING MIGRATION — NOT DEPLOYED: transport_trip_assignments]', () => {
  let service: SyncHelperService;
  let prisma: any;
  let tx: any;

  beforeEach(async () => {
    // tx mocks back softDeleteStudentCascade (the REST-parity student cascade).
    tx = {
      students: { update: jest.fn().mockResolvedValue({ id: 'id-1' }) },
      student_enrollments: {
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      bed_allocations: {
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      transport_assignments: {
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      club_memberships: {
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      student_house_assignments: {
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      // The learner's trip seats end with the other memberships (the table is
      // probed first, then updated).
      transport_trip_assignments: {
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      audit_logs: { create: jest.fn().mockResolvedValue({}) },
      $queryRaw: jest.fn().mockResolvedValue([{ present: true }]),
      // releaseStudentMemberships ends the boarding-HOUSE allocation with raw
      // SQL — that table has no Prisma model.
      $executeRaw: jest.fn().mockResolvedValue(1),
      // the class cascade deactivates the class and its sections in one tx
      classes: {
        // The cascade reads the row's cohort marker: NULL on a typed class.
        findFirst: jest.fn().mockResolvedValue({ source_cohort_key: null }),
        update: jest.fn().mockResolvedValue({ id: 'id-1' }),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      class_sections: { updateMany: jest.fn().mockResolvedValue({ count: 2 }) },
    };
    prisma = {
      $queryRaw: jest.fn(),
      $executeRaw: jest.fn().mockResolvedValue(1),
      $transaction: jest.fn().mockImplementation(async (cb: any) => cb(tx)),
      // ownership pre-check for the student cascade (tenant-scoped)
      students: { findFirst: jest.fn().mockResolvedValue({ id: 'id-1' }) },
      // same pre-check for the class cascade
      classes: { findFirst: jest.fn().mockResolvedValue({ id: 'id-1' }) },
      // pre-check for the offline attendance-register delete (status guard)
      attendance_records: {
        // FR-016: the register carries its resolved school leaf.
        findFirst: jest.fn().mockResolvedValue({
          status: 'draft',
          organization_id: 'org-1',
          class_id: 'class-1',
          date: new Date('2026-08-14T00:00:00.000Z'),
        }),
      },
      // attendance-5: the discard writes its audit fact on the same client
      audit_logs: { create: jest.fn().mockResolvedValue({}) },
      // startOfTenantLocalDay resolves the tenant timezone
      tenants: {
        findUnique: jest.fn().mockResolvedValue({ timezone: 'Africa/Nairobi' }),
      },
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SyncHelperService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(SyncHelperService);
  });

  it('exports the allow-list of syncable tables', () => {
    expect(ALLOWED_SYNC_TABLES).toEqual([
      'attendance_records',
      'grades',
      'security_rounds',
      'students',
      'classes',
    ]);
  });

  describe('queryTableSafe', () => {
    const since = new Date('2026-04-01T00:00:00Z');
    const tenant = 'tenant-1';

    it.each(['students', 'classes', 'subjects', 'staff'])(
      'queries %s with tenant + since when since is provided',
      async (table) => {
        prisma.$queryRaw.mockResolvedValue([{ id: '1' }]);
        const rows = await service.queryTableSafe(
          table,
          tenant,
          since,
          TENANT_WIDE,
        );
        expect(rows).toEqual([{ id: '1' }]);
        expect(prisma.$queryRaw).toHaveBeenCalledTimes(1);
      },
    );

    it.each(['students', 'classes', 'subjects', 'staff'])(
      'queries %s with tenant only when since is null',
      async (table) => {
        prisma.$queryRaw.mockResolvedValue([]);
        const rows = await service.queryTableSafe(
          table,
          tenant,
          null,
          TENANT_WIDE,
        );
        expect(rows).toEqual([]);
        expect(prisma.$queryRaw).toHaveBeenCalledTimes(1);
      },
    );

    // Offline-first completeness (HIGH): the pull must return the FULL roster,
    // not a fixed LIMIT 100 page. Since getOfflinePack advances lastSync to now,
    // any row not delivered on the first pull is permanently excluded from later
    // `since` pulls — so a >100-row roster must page to exhaustion, here across
    // two pages (a full 500 then a short tail).
    it('pages the full roster past one page (no fixed-LIMIT truncation)', async () => {
      const fullPage = Array.from({ length: 500 }, (_, i) => ({
        id: `id-${String(i).padStart(4, '0')}`,
      }));
      const tailPage = Array.from({ length: 12 }, (_, i) => ({
        id: `id-1${String(i).padStart(4, '0')}`,
      }));
      prisma.$queryRaw
        .mockResolvedValueOnce(fullPage)
        .mockResolvedValueOnce(tailPage);

      const rows = await service.queryTableSafe(
        'students',
        tenant,
        since,
        TENANT_WIDE,
      );

      expect(rows).toHaveLength(512); // 500 + 12 — not capped at one page
      expect(prisma.$queryRaw).toHaveBeenCalledTimes(2);
    });

    it('returns [] for unknown tables (default branch)', async () => {
      const rows = await service.queryTableSafe(
        'evil_drop_table',
        tenant,
        since,
        TENANT_WIDE,
      );
      expect(rows).toEqual([]);
      expect(prisma.$queryRaw).not.toHaveBeenCalled();
    });

    it('forwards prisma rejections', async () => {
      prisma.$queryRaw.mockRejectedValue(new Error('connection lost'));
      await expect(
        service.queryTableSafe('students', tenant, since, TENANT_WIDE),
      ).rejects.toThrow('connection lost');
    });
  });

  // R44: the incremental pull must deliver tombstones (ids soft-deleted since
  // the device's last sync) or a withdrawn student / deactivated class persists
  // on-device forever (the live pull never signals a deletion).
  describe('queryTombstonesSafe', () => {
    const since = new Date('2026-04-01T00:00:00Z');
    const tenant = 'tenant-1';

    it.each(['students', 'staff', 'classes'])(
      'returns the tombstoned ids for %s',
      async (table) => {
        prisma.$queryRaw.mockResolvedValue([
          { id: 'gone-1' },
          { id: 'gone-2' },
        ]);
        const ids = await service.queryTombstonesSafe(
          table,
          tenant,
          since,
          TENANT_WIDE,
        );
        expect(ids).toEqual(['gone-1', 'gone-2']);
        expect(prisma.$queryRaw).toHaveBeenCalledTimes(1);
      },
    );

    it('returns [] for a table with no soft-delete concept (subjects)', async () => {
      const ids = await service.queryTombstonesSafe(
        'subjects',
        tenant,
        since,
        TENANT_WIDE,
      );
      expect(ids).toEqual([]);
      expect(prisma.$queryRaw).not.toHaveBeenCalled();
    });

    it('pages the full tombstone set past one page', async () => {
      const full = Array.from({ length: 500 }, (_, i) => ({
        id: `id-${String(i).padStart(4, '0')}`,
      }));
      prisma.$queryRaw
        .mockResolvedValueOnce(full)
        .mockResolvedValueOnce([{ id: 'tail-1' }]);
      const ids = await service.queryTombstonesSafe(
        'students',
        tenant,
        since,
        TENANT_WIDE,
      );
      expect(ids).toHaveLength(501);
      expect(prisma.$queryRaw).toHaveBeenCalledTimes(2);
    });
  });

  describe('softDeleteSafe', () => {
    // students and classes no longer go through $executeRaw at all — each
    // delegates to its canonical REST cascade (softDeleteStudentCascade /
    // softDeleteClassCascade), so an offline delete and an online delete leave
    // the tenant in the same state. The raw-SQL contract below applies to every
    // OTHER syncable table.
    it.each(
      ALLOWED_SYNC_TABLES.filter(
        (t) => t !== 'students' && t !== 'classes',
      ).map((t) => [t]),
    )('issues exactly one $executeRaw for %s', async (table) => {
      await service.softDeleteSafe(table as SyncableTable, 'id-1', 't-1');
      expect(prisma.$executeRaw).toHaveBeenCalledTimes(1);
    });

    // grades/clinic_visits carry a deleted_at column and MUST be soft-deleted
    // (BDB-5 added clinic_visits' column in 20260610184814 — a medical
    // record). attendance_records/security_rounds hard-DELETE (no deleted_at).
    const sqlOf = (mock: jest.Mock): string =>
      (mock.mock.calls[0][0] as string[]).join(' ');

    it.each([['grades']] as const)(
      'soft-deletes %s via UPDATE ... SET deleted_at',
      async (table) => {
        await service.softDeleteSafe(table as SyncableTable, 'id-1', 't-1');
        const sql = sqlOf(prisma.$executeRaw);
        expect(sql).toMatch(/UPDATE/i);
        expect(sql).toMatch(/deleted_at/i);
        expect(sql).not.toMatch(/DELETE FROM/i);
      },
    );

    // STRICTER REWRITE: the old test only asserted a bare `UPDATE students SET
    // deleted_at` — the exact bug this fix removes. The offline student DELETE
    // must now run the SAME cascade as the REST sibling
    // (StudentsCoreService.remove → softDeleteStudentCascade): tombstone the
    // student AND its live enrolments, vacate its occupied bed, deactivate its
    // transport assignments. Financial/academic history is retained by design
    // (the cascade never touches those tables).
    describe('students — REST-parity soft-delete cascade', () => {
      it('verifies tenant ownership, then cascades in one transaction', async () => {
        await service.softDeleteSafe('students', 'id-1', 't-1');

        // Ownership gate: the sync path pre-verifies the id belongs to the
        // caller, and the cascade's students.update also carries the tenant and
        // live-row predicates (INV-TENANCY-001).
        expect(prisma.students.findFirst).toHaveBeenCalledWith(
          expect.objectContaining({
            where: { id: 'id-1', tenant_id: 't-1' },
          }),
        );
        expect(prisma.$transaction).toHaveBeenCalledTimes(1);
        expect(tx.students.update).toHaveBeenCalledWith(
          expect.objectContaining({
            where: { id: 'id-1', tenant_id: 't-1', deleted_at: null },
            data: expect.objectContaining({ deleted_at: expect.any(Date) }),
          }),
        );
        expect(tx.student_enrollments.updateMany).toHaveBeenCalledWith(
          expect.objectContaining({
            // Only LIVE memberships are tombstoned — completed/withdrawn/
            // transferred enrolments are academic history and must survive a
            // student soft-delete (see student-soft-delete.helper.ts).
            where: {
              student_id: 'id-1',
              tenant_id: 't-1',
              status: { in: ['active', 'enrolled'] },
              deleted_at: null,
            },
            data: expect.objectContaining({ deleted_at: expect.any(Date) }),
          }),
        );
        expect(tx.bed_allocations.updateMany).toHaveBeenCalledWith(
          expect.objectContaining({
            where: { student_id: 'id-1', tenant_id: 't-1', status: 'occupied' },
            data: expect.objectContaining({ status: 'vacated' }),
          }),
        );
        expect(tx.transport_assignments.updateMany).toHaveBeenCalledWith(
          expect.objectContaining({
            where: { student_id: 'id-1', tenant_id: 't-1', is_active: true },
            data: expect.objectContaining({ is_active: false }),
          }),
        );
        // …and the two releases the two lifecycle paths BOTH used to miss: a
        // leaver kept a club place and a boarding-house place that no writer
        // in the codebase could clear.
        expect(tx.club_memberships.updateMany).toHaveBeenCalledWith(
          expect.objectContaining({
            where: { student_id: 'id-1', tenant_id: 't-1', is_active: true },
            data: expect.objectContaining({ is_active: false }),
          }),
        );
        expect(tx.$executeRaw).toHaveBeenCalledTimes(1);
        expect(
          (
            tx.$executeRaw.mock.calls[0][0] as { strings: string[] }
          ).strings.join('?'),
        ).toContain('public.boarding_house_allocations');
        // No bare raw UPDATE on the PRISMA client any more — the cascade IS the
        // delete. (The tx-scoped raw above is part of the cascade.)
        expect(prisma.$executeRaw).not.toHaveBeenCalled();
      });

      it('is a silent no-op for a foreign/unknown student id (old 0-row UPDATE parity)', async () => {
        prisma.students.findFirst.mockResolvedValue(null);
        await expect(
          service.softDeleteSafe('students', 'foreign-id', 't-1'),
        ).resolves.toBeUndefined();
        expect(prisma.$transaction).not.toHaveBeenCalled();
        expect(tx.students.update).not.toHaveBeenCalled();
        expect(prisma.$executeRaw).not.toHaveBeenCalled();
      });
    });

    it.each([['attendance_records'], ['security_rounds']] as const)(
      'hard-deletes %s via tenant-scoped DELETE (no deleted_at column)',
      async (table) => {
        await service.softDeleteSafe(table as SyncableTable, 'id-1', 't-1');
        const sql = sqlOf(prisma.$executeRaw);
        expect(sql).toMatch(/DELETE FROM/i);
        expect(sql).not.toMatch(/deleted_at/i);
        // tenant isolation: every delete is scoped by tenant_id
        expect(sql).toMatch(/tenant_id/i);
      },
    );

    it('FR-016 INV-TENANCY-001: the attendance register DELETE predicates tenant_id AND its school leaf', async () => {
      await service.softDeleteSafe('attendance_records', 'id-1', 't-1');
      expect(sqlOf(prisma.$executeRaw)).toMatch(
        /tenant_id = .* AND organization_id = /i,
      );
      expect(prisma.$executeRaw.mock.calls[0]).toContain('org-1');
    });

    // An approved register is the official record: the offline delete refuses
    // it before any SQL runs, and an approval that lands between the read and
    // the DELETE (zero rows affected) surfaces as a conflict, not a silent no-op.
    describe('approved attendance register (official record)', () => {
      it('refuses to hard-delete an approved register and runs no DELETE', async () => {
        prisma.attendance_records.findFirst.mockResolvedValueOnce({
          status: 'approved',
        });
        await expect(
          service.softDeleteSafe('attendance_records', 'id-1', 't-1'),
        ).rejects.toBeInstanceOf(ConflictException);
        expect(prisma.$executeRaw).not.toHaveBeenCalled();
      });

      it('the DELETE itself carries the draft-only status predicate', async () => {
        await service.softDeleteSafe('attendance_records', 'id-1', 't-1');
        expect(sqlOf(prisma.$executeRaw)).toMatch(/status = 'draft'/);
      });

      it('an approval committed after the read conflicts instead of succeeding', async () => {
        prisma.$executeRaw.mockResolvedValueOnce(0);
        await expect(
          service.softDeleteSafe('attendance_records', 'id-1', 't-1'),
        ).rejects.toBeInstanceOf(ConflictException);
      });

      it('an unknown or foreign id stays a silent no-op', async () => {
        prisma.attendance_records.findFirst.mockResolvedValueOnce(null);
        await expect(
          service.softDeleteSafe('attendance_records', 'id-1', 't-1'),
        ).resolves.toBeUndefined();
        expect(prisma.$executeRaw).not.toHaveBeenCalled();
      });
    });

    // classes is soft-DEACTIVATED (is_active=false), mirroring the REST path
    // ClassesService.remove() — NEVER a hard DELETE (which would FK-500 on
    // attendance.class_id and cascade away child history).
    it('REGRESSION: soft-deletes a class through the SAME cascade the REST path uses', async () => {
      // This used to be a bare `UPDATE classes SET is_active = false`, with a
      // comment claiming parity with ClassesService.remove(). That method calls
      // softDeleteClassCascade, which also deactivates the class's SECTIONS —
      // and reads filter class_sections.is_active, so flipping only the parent
      // left the "deleted" class still live through an orphaned active section.
      // An offline delete and an online delete must not leave two states.
      prisma.classes.findFirst.mockResolvedValue({ id: 'id-1' });

      await service.softDeleteSafe('classes', 'id-1', 't-1');

      expect(prisma.classes.findFirst).toHaveBeenCalledWith({
        where: { id: 'id-1', tenant_id: 't-1' },
        select: { id: true },
      });
      // The cascade runs in a transaction and touches class_sections too.
      expect(prisma.$transaction).toHaveBeenCalled();
    });

    it('FR-005.b refuses the offline delete of a class derived from a cohort', async () => {
      tx.classes.findFirst.mockResolvedValueOnce({ source_cohort_key: 'k-1' });

      await expect(
        service.softDeleteSafe('classes', 'id-1', 't-1'),
      ).rejects.toMatchObject({ code: 'ACADEMIC.CLASS.DERIVED_READ_ONLY' });

      expect(tx.classes.update).not.toHaveBeenCalled();
      expect(tx.class_sections.updateMany).not.toHaveBeenCalled();
    });

    it('does not touch a class belonging to another tenant', async () => {
      prisma.classes.findFirst.mockResolvedValue(null);

      await service.softDeleteSafe('classes', 'id-1', 't-1');

      expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it('forwards prisma errors from $executeRaw', async () => {
      prisma.$executeRaw.mockRejectedValue(new Error('row locked'));
      await expect(
        service.softDeleteSafe('grades', 'id-1', 't-1'),
      ).rejects.toThrow('row locked');
    });

    it('does nothing for unsupported table (TS-only safety)', async () => {
      await service.softDeleteSafe(
        'forbidden' as unknown as SyncableTable,
        'id-1',
        't-1',
      );
      expect(prisma.$executeRaw).not.toHaveBeenCalled();
    });
  });

  describe('touchUpdatedAtSafe', () => {
    it.each(ALLOWED_SYNC_TABLES.map((t) => [t]))(
      'issues an updated_at touch for %s',
      async (table) => {
        await service.touchUpdatedAtSafe(table as SyncableTable, 'id-1', 't-1');
        expect(prisma.$executeRaw).toHaveBeenCalledTimes(1);
      },
    );

    it('does nothing for unsupported table (TS-only safety)', async () => {
      await service.touchUpdatedAtSafe(
        'wat' as unknown as SyncableTable,
        'id-1',
        't-1',
      );
      expect(prisma.$executeRaw).not.toHaveBeenCalled();
    });

    it('forwards prisma errors from $executeRaw', async () => {
      prisma.$executeRaw.mockRejectedValue(new Error('deadlock'));
      await expect(
        service.touchUpdatedAtSafe('grades', 'id-1', 't-1'),
      ).rejects.toThrow('deadlock');
    });
  });
});
