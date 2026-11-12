import { DomainException as F25DomainException } from '../common/errors/domain.exception';
import { ErrorCode as F25ErrorCode } from '../common/errors/error-codes';
import {
  classifyFiltered as f25Classify,
  filterException as f25Filter,
} from '../common/filters/error-envelope.fixture';
import * as f25Policy from '../common/graph-native-offline-journeys-policy-helper';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { SyncConflictReadService } from './sync-conflict-read.service';

describe('SyncConflictReadService', () => {
  const attendanceFindFirst = jest.fn();
  const gradeFindFirst = jest.fn();
  const assertCanDelete = jest.fn();
  const service = new SyncConflictReadService(
    {
      attendance_records: { findFirst: attendanceFindFirst },
      grades: { findFirst: gradeFindFirst },
    } as never,
    { assertCanDelete } as never,
  );

  beforeEach(() => {
    jest.clearAllMocks();
    assertCanDelete.mockResolvedValue(undefined);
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
    for (const code of [F25ErrorCode.SYNC_CONFLICT, F25ErrorCode.AUTH_SESSION_EXPIRED]) {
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
