import { DomainException as F25DomainException } from '../common/errors/domain.exception';
import { ErrorCode as F25ErrorCode } from '../common/errors/error-codes';
import {
  classifyFiltered as f25Classify,
  filterException as f25Filter,
} from '../common/filters/error-envelope.fixture';
import * as f25Policy from '../common/graph-native-offline-journeys-policy-helper';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { SyncConflictReadService } from './sync-conflict-read.service';
import { latestCorrection } from '../attendance/attendance-effective-mark.helper';

describe('SyncConflictReadService', () => {
  const attendanceFindFirst = jest.fn();
  const gradeFindFirst = jest.fn();
  const assertCanDelete = jest.fn();
  const userRolesFindMany = jest.fn();
  const service = new SyncConflictReadService(
    {
      attendance_records: { findFirst: attendanceFindFirst },
      grades: { findFirst: gradeFindFirst },
      user_roles: { findMany: userRolesFindMany },
    } as never,
    { assertCanDelete } as never,
  );

  beforeEach(() => {
    jest.clearAllMocks();
    assertCanDelete.mockResolvedValue(undefined);
    // Default caller: a tenant-wide admin (organization_id NULL).
    userRolesFindMany.mockResolvedValue([
      { role: 'admin', organization_id: null },
    ]);
  });

  /**
   * Fake Prisma findFirst that honours the id, tenant and school predicates the
   * service sends, so a sibling-school row is genuinely filtered out.
   */
  function scopedFindFirst(
    rows: Array<Record<string, unknown>>,
    schoolPath: (row: Record<string, unknown>) => string | undefined,
  ) {
    return jest.fn(async ({ where }: { where: Record<string, unknown> }) => {
      const row = rows.find(
        (r) => r.id === where.id && r.tenant_id === where.tenant_id,
      );
      if (!row) return null;
      const inList = (
        (where.classes as { organization_id?: { in?: string[] } } | undefined)
          ?.organization_id ??
        (
          where.class_sections as
            { classes?: { organization_id?: { in?: string[] } } } | undefined
        )?.classes?.organization_id
      )?.in;
      if (inList && !inList.includes(schoolPath(row) ?? '')) return null;
      return row;
    });
  }

  // CTO 2026-11-10 (FIRST TASK): GET /sync/conflicts/:table/:id applies the
  // actor's school scope (ADR-006). A sibling-school row in the same tenant
  // answers the identical 404 as an absent row.
  it('CTO-conflict-read-school-scope: a sibling-school attendance row in the same tenant answers the identical 404', async () => {
    userRolesFindMany.mockResolvedValue([
      { role: 'teacher', organization_id: 'school-a' },
    ]);
    attendanceFindFirst.mockImplementation(
      scopedFindFirst(
        [
          {
            id: 'att-a',
            tenant_id: 'tenant-a',
            classes: { organization_id: 'school-a' },
          },
          {
            id: 'att-b',
            tenant_id: 'tenant-a',
            classes: { organization_id: 'school-b' },
          },
        ],
        (row) => (row.classes as { organization_id: string }).organization_id,
      ),
    );

    const sibling = await service
      .read('attendance_records', 'att-b', 'tenant-a', 'user-a', ['teacher'])
      .catch((e: unknown) => e);
    const absent = await service
      .read('attendance_records', 'att-missing', 'tenant-a', 'user-a', [
        'teacher',
      ])
      .catch((e: unknown) => e);

    expect(sibling).toBeInstanceOf(NotFoundException);
    expect(absent).toBeInstanceOf(NotFoundException);
    expect((sibling as NotFoundException).message).toBe(
      (absent as NotFoundException).message,
    );
    expect(attendanceFindFirst).toHaveBeenCalledWith({
      where: {
        id: 'att-b',
        tenant_id: 'tenant-a',
        classes: { organization_id: { in: ['school-a'] } },
      },
      include: expect.any(Object),
    });
  });

  it('CTO-conflict-read-school-scope: a sibling-school grade in the same tenant answers 404 and an in-school grade is returned', async () => {
    userRolesFindMany.mockResolvedValue([
      { role: 'teacher', organization_id: 'school-a' },
    ]);
    gradeFindFirst.mockImplementation(
      scopedFindFirst(
        [
          {
            id: 'grade-a',
            tenant_id: 'tenant-a',
            class_sections: { classes: { organization_id: 'school-a' } },
          },
          {
            id: 'grade-b',
            tenant_id: 'tenant-a',
            class_sections: { classes: { organization_id: 'school-b' } },
          },
        ],
        (row) =>
          (row.class_sections as { classes: { organization_id: string } })
            .classes.organization_id,
      ),
    );

    await expect(
      service.read('grades', 'grade-b', 'tenant-a', 'user-a', ['teacher']),
    ).rejects.toBeInstanceOf(NotFoundException);
    await expect(
      service.read('grades', 'grade-a', 'tenant-a', 'user-a', ['teacher']),
    ).resolves.toMatchObject({ id: 'grade-a' });
    expect(assertCanDelete).toHaveBeenCalledTimes(1);
  });

  it('refuses a queued table with no authorized conflict-evidence contract', async () => {
    await expect(
      service.read('assessments', 'record-1', 'tenant-a', 'user-a', [
        'teacher',
      ]),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(assertCanDelete).not.toHaveBeenCalled();
    expect(attendanceFindFirst).not.toHaveBeenCalled();
    expect(gradeFindFirst).not.toHaveBeenCalled();
  });

  it('authorizes and tenant-scopes an attendance conflict read', async () => {
    const row = { id: 'attendance-1', tenant_id: 'tenant-a' };
    attendanceFindFirst.mockResolvedValue(row);

    await expect(
      service.read('attendance_records', row.id, 'tenant-a', 'user-a', [
        'teacher',
      ]),
    ).resolves.toBe(row);
    expect(assertCanDelete).toHaveBeenCalledWith(
      'attendance_records',
      row.id,
      'tenant-a',
      'user-a',
      ['teacher'],
    );
    expect(attendanceFindFirst).toHaveBeenCalledWith({
      where: { id: row.id, tenant_id: 'tenant-a' },
      include: {
        attendance_entries: {
          select: {
            student_id: true,
            status: true,
            notes: true,
            updated_at: true,
            attendance_entry_corrections: latestCorrection('tenant-a'),
          },
        },
      },
    });
  });

  it('does not turn an absent or foreign-tenant grade into no-conflict evidence', async () => {
    gradeFindFirst.mockResolvedValue(null);

    await expect(
      service.read('grades', 'grade-b', 'tenant-a', 'user-a', ['admin']),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(gradeFindFirst).toHaveBeenCalledWith({
      where: { id: 'grade-b', tenant_id: 'tenant-a' },
    });
  });
});

describe('feature 25 native offline journeys anchors', () => {
  it('primitive: BP-BLUEPRINT-0314-R02-AC-001: A 409, 401, timeout or exhausted retry budget cannot delete an unresolved intent', () => {
    for (const code of [
      F25ErrorCode.SYNC_CONFLICT,
      F25ErrorCode.AUTH_SESSION_EXPIRED,
    ]) {
      const failure = f25Classify(f25Filter(new F25DomainException(code, 'x')));
      const t = f25Policy.intentTransitionAfterFailure(failure, 1, 8);
      expect(t.delete_intent).toBe(false);
      expect(t.preserve_work).toBe(true);
    }
    const timeout = f25Policy.classifyClientAnswer({ status: null }, 1024);
    const exhausted = f25Policy.intentTransitionAfterFailure(timeout, 8, 8);
    expect(exhausted).toMatchObject({
      state: 'attention',
      delete_intent: false,
      report_success: false,
    });
  });
});
