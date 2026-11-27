import { ConflictException } from '@nestjs/common';
import { advanceAttendanceRecordVersions } from './attendance-record-version.helper';
import {
  atTimestampVersion,
  timestampMatchesVersion,
} from '../common/timestamp-version';

describe('attendance aggregate version advancement', () => {
  const BASE = new Date('2026-08-24T08:00:00.000Z');

  function statefulTx(interleave = false) {
    const row = {
      id: 'record-1',
      tenant_id: 'tenant-1',
      organization_id: 'org-1',
      updated_at: new Date(BASE),
    };
    const tx = {
      attendance_records: {
        findMany: jest.fn(async () => [
          {
            id: row.id,
            organization_id: row.organization_id,
            updated_at: new Date(row.updated_at),
          },
        ]),
        updateMany: jest.fn(async ({ where, data }: any) => {
          if (interleave) {
            row.updated_at = new Date('2026-08-24T08:01:00.000Z');
            interleave = false;
          }
          if (
            where.id !== row.id ||
            where.tenant_id !== row.tenant_id ||
            where.organization_id !== row.organization_id ||
            !timestampMatchesVersion(row.updated_at, where.updated_at)
          ) {
            return { count: 0 };
          }
          row.updated_at = data.updated_at;
          return { count: 1 };
        }),
      },
    };
    return { tx: tx as any, row };
  }

  it('advances updated_at monotonically using the observed version as a CAS', async () => {
    const db = statefulTx();
    const before = db.row.updated_at;

    await advanceAttendanceRecordVersions(db.tx, ['record-1'], 'tenant-1', [
      'org-1',
    ]);

    expect(db.row.updated_at.getTime()).toBeGreaterThan(BASE.getTime());
    expect(db.row.updated_at).not.toBe(before);
    expect(db.tx.attendance_records.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          updated_at: atTimestampVersion(BASE),
        }),
      }),
    );
  });

  it('rejects when a second writer advances the aggregate before the CAS', async () => {
    const db = statefulTx(true);

    await expect(
      advanceAttendanceRecordVersions(db.tx, ['record-1'], 'tenant-1', [
        'org-1',
      ]),
    ).rejects.toBeInstanceOf(ConflictException);

    expect(db.row.updated_at).toEqual(new Date('2026-08-24T08:01:00.000Z'));
  });
});
