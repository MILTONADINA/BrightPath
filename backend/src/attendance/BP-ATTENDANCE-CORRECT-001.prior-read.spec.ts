// BP-ATTENDANCE-CORRECT-001 (feature 31, "Correcting a mark", rules 11, 13 and
// 14): the bulk entry write reads the prior mark of every entry it was asked to
// write. A batch over several registers and learners, whose registers already
// hold more marks than one read returns, must not lose any entry's correction.
import { ErrorCode } from '../common/errors/error-codes';
import { upsertAttendanceEntriesInTransaction } from './attendance-entry-transaction.helper';

const TENANT = 'tenant-1';
const ORG = 'org-1';
const SIZE = 26;

interface Row {
  id: string;
  tenant_id: string;
  organization_id: string;
  attendance_record_id: string;
  student_id: string;
  status: string;
  notes: string | null;
  arrival_time: Date | null;
  attendance_entry_corrections: {
    status: string;
    organization_id: string;
    corrected_at: Date;
  }[];
}

type Condition = string | { in: string[] };
type Where = { OR?: Where[] } & Partial<
  Record<
    | 'tenant_id'
    | 'organization_id'
    | 'attendance_record_id'
    | 'student_id'
    | 'id',
    Condition
  >
>;

function matches(row: Row, { OR, ...fields }: Where): boolean {
  if (OR && !OR.some((branch) => matches(row, branch))) return false;
  return Object.entries(fields).every(([key, condition]) => {
    const value = row[key as keyof typeof fields];
    return typeof condition === 'string'
      ? value === condition
      : condition.in.includes(value);
  });
}

/**
 * SIZE committed registers that each hold a mark for SIZE learners, returned in
 * insertion order and cut at `take`. The last mark has a correction: stored
 * present, effective late.
 */
function world() {
  const rows: Row[] = [];
  for (let r = 0; r < SIZE; r++) {
    for (let s = 0; s < SIZE; s++) {
      rows.push({
        id: `entry-${r}-${s}`,
        tenant_id: TENANT,
        organization_id: ORG,
        attendance_record_id: `rec-${r}`,
        student_id: `stu-${s}`,
        status: 'present',
        notes: null,
        arrival_time: null,
        attendance_entry_corrections: [],
      });
    }
  }
  const corrected = rows[rows.length - 1];
  corrected.attendance_entry_corrections = [
    {
      status: 'late',
      organization_id: ORG,
      corrected_at: new Date('2026-03-11T00:00:00Z'),
    },
  ];
  const saved = ({ attendance_entry_corrections: _versions, ...row }: Row) =>
    row;
  const tx = {
    attendance_records: {
      findMany: jest.fn(
        async ({ where }: { where: { id: { in: string[] } } }) =>
          where.id.in.map((id) => ({
            id,
            organization_id: ORG,
            status: 'submitted',
            updated_at: new Date('2026-03-10T00:00:00Z'),
          })),
      ),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    attendance_entries: {
      findMany: jest.fn(async (args: { where: Where; take?: number }) =>
        rows.filter((row) => matches(row, args.where)).slice(0, args.take),
      ),
      update: jest.fn(async (args: { where: { id: string } }) =>
        saved(rows.find((row) => row.id === args.where.id)!),
      ),
      upsert: jest.fn(async ({ create }: { create: Row }) => ({ ...create })),
    },
    audit_logs: { create: jest.fn() },
  };
  return { tx, corrected };
}

/** One learner per register (rec-n, stu-n): a 26 x 26 = 676 row cross product. */
const batch = (correctedStatus: string) =>
  Array.from({ length: SIZE }, (_, n) => ({
    tenant_id: TENANT,
    attendance_record_id: `rec-${n}`,
    student_id: `stu-${n}`,
    status: n === SIZE - 1 ? correctedStatus : 'present',
  }));

const write = (w: ReturnType<typeof world>, correctedStatus: string) =>
  upsertAttendanceEntriesInTransaction(
    w.tx as never,
    batch(correctedStatus),
    TENANT,
  );

describe('BP-ATTENDANCE-CORRECT-001: bulk write over more than 500 crossed rows', () => {
  it('refuses the superseded stored mark of a corrected entry and writes nothing', async () => {
    const w = world();

    await expect(write(w, 'present')).rejects.toMatchObject({
      code: ErrorCode.ATTENDANCE_CORRECTION_CONFLICT,
    });
    expect(w.tx.attendance_entries.update).not.toHaveBeenCalled();
    expect(w.tx.attendance_entries.upsert).not.toHaveBeenCalled();
  });

  it('leaves the stored entry and answers with the effective mark when the batch carries it', async () => {
    const w = world();

    const returned = await write(w, 'late');

    expect(returned).toHaveLength(SIZE);
    expect(returned).toContainEqual(
      expect.objectContaining({
        id: w.corrected.id,
        status: 'late',
        original_status: 'present',
      }),
    );
    expect(w.tx.attendance_entries.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ id: w.corrected.id }),
        data: expect.objectContaining({ status: undefined }),
      }),
    );
    expect(w.tx.attendance_entries.upsert).not.toHaveBeenCalled();
  });
});
