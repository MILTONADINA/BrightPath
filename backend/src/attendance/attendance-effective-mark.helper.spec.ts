// BP-ATTENDANCE-CORRECT-001 (feature 31, "Correcting a mark", rules 10, 13 and
// 14): the effective-mark rule itself, and the named 503 when a reader cannot
// see the corrections.
import { PendingMigrationException } from '../common/pending-schema.helper';
import type { PrismaService } from '../prisma/prisma.service';
import {
  correctedMarkShifts,
  effectiveCount,
  effectiveEntry,
  effectiveGroups,
  effectiveRegister,
  writesStoredMark,
  writtenEntry,
} from './attendance-effective-mark.helper';
import {
  findAttendanceRecord,
  findUpdatedAttendanceRecord,
} from './attendance-record-read.helper';
import { computeWeeklySummary } from './attendance-weekly-summary.helper';

const SCHOOL = 'school-1';
const version = (status: string, organization_id = SCHOOL, at = 2) => ({
  status,
  organization_id,
  corrected_at: new Date(Date.UTC(2026, 0, at)),
});
const entry = (status: string, ...versions: ReturnType<typeof version>[]) => ({
  id: 'e-1',
  status,
  updated_at: new Date(Date.UTC(2026, 0, 1)),
  attendance_entry_corrections: versions,
});

describe('the effective mark', () => {
  it('is the latest version, keeps the original and moves updated_at', () => {
    const read = effectiveEntry(
      entry('present', version('late', SCHOOL, 3), version('absent')),
      SCHOOL,
    );

    expect(read).toEqual({
      id: 'e-1',
      status: 'late',
      original_status: 'present',
      updated_at: new Date(Date.UTC(2026, 0, 3)),
    });
  });

  it('is the stored mark when no version belongs to the school', () => {
    const stored = { id: 'e-1', status: 'present' };

    expect(effectiveEntry(entry('present'), SCHOOL)).toEqual({
      ...stored,
      updated_at: new Date(Date.UTC(2026, 0, 1)),
    });
    expect(
      effectiveEntry(entry('present', version('absent', 'school-2')), SCHOOL),
    ).not.toHaveProperty('original_status');
    expect(effectiveEntry(stored, SCHOOL)).toEqual(stored);
  });

  it('applies to every entry of a register in the register school', () => {
    const register = effectiveRegister({
      organization_id: SCHOOL,
      attendance_entries: [
        entry('absent', version('present')),
        entry('absent'),
      ],
    });

    expect(register.attendance_entries.map((e) => e.status)).toEqual([
      'present',
      'absent',
    ]);
  });

  it('is never rewritten in place', () => {
    const corrected = { status: 'late', original_status: 'present' };

    expect(writesStoredMark({ status: 'present' }, 'absent')).toBe(true);
    expect(writesStoredMark(corrected, 'late')).toBe(false);
    expect(() => writesStoredMark(corrected, 'present')).toThrow(
      'change it through the correction operation',
    );
    expect(writtenEntry({ status: 'present' }, corrected)).toEqual(corrected);
    expect(writtenEntry({ status: 'absent' }, { status: 'present' })).toEqual({
      status: 'absent',
    });
  });

  it('moves stored counts and groups by the corrected differences', () => {
    const shifts = [{ student_id: 'a', from: 'absent', to: 'present' }];

    expect(effectiveCount(2, shifts, 'present')).toBe(3);
    expect(effectiveCount(1, shifts, 'absent')).toBe(0);
    expect(effectiveGroups([{ status: 'absent', marks: 1 }], shifts)).toEqual([
      { status: 'present', marks: 1 },
    ]);
    expect(
      effectiveGroups(
        [
          { student_id: 'a', status: 'absent', marks: 2 },
          { student_id: 'b', status: 'present', marks: 1 },
        ],
        shifts,
      ),
    ).toEqual([
      { student_id: 'a', status: 'absent', marks: 1 },
      { student_id: 'b', status: 'present', marks: 1 },
      { student_id: 'a', status: 'present', marks: 1 },
    ]);
  });

  it('reads every corrected entry of a population, page by page', async () => {
    const row = (n: number) => ({
      id: `e-${n}`,
      student_id: `s-${n}`,
      status: 'absent',
      organization_id: SCHOOL,
      attendance_entry_corrections: [version(n === 0 ? 'absent' : 'present')],
    });
    const findMany = jest
      .fn()
      .mockResolvedValueOnce(Array.from({ length: 1000 }, (_, n) => row(n)))
      .mockResolvedValueOnce([row(1000)]);

    const shifts = await correctedMarkShifts(
      { attendance_entries: { findMany } } as never,
      'tenant-1',
      { tenant_id: 'tenant-1' },
    );

    // Entry 0 was corrected back to its stored mark, so it moves nothing.
    expect(shifts).toHaveLength(1000);
    expect(findMany).toHaveBeenCalledTimes(2);
    expect(findMany.mock.calls[1][0]).toMatchObject({
      where: {
        AND: expect.arrayContaining([{ id: { gt: 'e-999' } }]) as unknown,
      },
    });
  });

  it('answers the named 503, never the stored mark, without the corrections', async () => {
    const missing = jest
      .fn()
      .mockRejectedValue(
        Object.assign(new Error('missing relation'), { code: 'P2021' }),
      );
    const prisma = {
      attendance_records: { findFirst: missing },
      attendance_entries: {
        findMany: missing,
        groupBy: jest.fn().mockResolvedValue([]),
      },
      tenants: { findUnique: jest.fn().mockResolvedValue(null) },
    } as unknown as PrismaService;
    const leaf = { tenant_id: 'tenant-1', organization_id: SCHOOL };

    for (const read of [
      () => findAttendanceRecord(prisma, 'r-1', 'tenant-1', '', []),
      () => findUpdatedAttendanceRecord(prisma, 'r-1', leaf),
      () => computeWeeklySummary(prisma, 'tenant-1'),
    ]) {
      await expect(read()).rejects.toBeInstanceOf(PendingMigrationException);
    }
  });
});
