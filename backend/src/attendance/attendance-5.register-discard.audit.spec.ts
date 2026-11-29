import { ConflictException } from '@nestjs/common';
import { AttendanceRecordsService } from './attendance-records.service';
import { PrismaService } from '../prisma/prisma.service';

// Authz gates have their own specs; this one isolates the discard rule.
jest.mock('./attendance-record-authz.helper', () => ({
  resolveMutableAttendanceRecordLeaf: jest
    .fn()
    .mockResolvedValue('66666666-6666-4666-8666-666666666666'),
  resolveUpdatableAttendanceRecordLeaf: jest.fn(),
}));

const TENANT = '11111111-1111-4111-8111-111111111111';
const ORG = '66666666-6666-4666-8666-666666666666';
const RECORD = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const CLASS = '33333333-3333-4333-8333-333333333333';
const ACTOR = '99999999-9999-4999-8999-999999999999';

interface Row {
  id: string;
  tenant_id: string;
  organization_id: string;
  class_id: string;
  date: Date;
  status: string;
}
interface Where {
  id: string;
  tenant_id: string;
  organization_id: string;
  status?: string | { not: string };
}

/** A stateful fake: a transaction that throws rolls rows and audit rows back. */
function fakeDb(rows: Row[], failAudit = false) {
  const audit: Array<Record<string, unknown>> = [];
  const matches = (r: Row, w: Where) =>
    r.id === w.id &&
    r.tenant_id === w.tenant_id &&
    r.organization_id === w.organization_id &&
    (w.status === undefined ||
      (typeof w.status === 'string'
        ? r.status === w.status
        : r.status !== w.status.not));
  const tx = {
    attendance_records: {
      findFirst: jest.fn(({ where }: { where: Where }) =>
        Promise.resolve(rows.find((r) => matches(r, where)) ?? null),
      ),
      deleteMany: jest.fn(({ where }: { where: Where }) => {
        const doomed = rows.filter((r) => matches(r, where));
        for (const r of doomed) rows.splice(rows.indexOf(r), 1);
        return Promise.resolve({ count: doomed.length });
      }),
    },
    audit_logs: {
      create: jest.fn(({ data }: { data: Record<string, unknown> }) => {
        if (failAudit) return Promise.reject(new Error('audit down'));
        audit.push(data);
        return Promise.resolve(data);
      }),
    },
  };
  const prisma = {
    ...tx,
    $transaction: jest.fn(async (fn: (t: typeof tx) => Promise<unknown>) => {
      const rowsBefore = [...rows];
      const auditBefore = [...audit];
      try {
        return await fn(tx);
      } catch (error) {
        rows.splice(0, rows.length, ...rowsBefore);
        audit.splice(0, audit.length, ...auditBefore);
        throw error;
      }
    }),
  };
  return { prisma, audit };
}

const row = (status: string): Row => ({
  id: RECORD,
  tenant_id: TENANT,
  organization_id: ORG,
  class_id: CLASS,
  date: new Date('2026-08-14T00:00:00.000Z'),
  status,
});

/**
 * attendance-5: a committed register is never deleted (it is corrected); an
 * uncommitted (draft) register may be discarded, and the discard writes an
 * audit fact in the same transaction.
 */
describe('attendance-5: removeRecord discards a draft only, with an audit fact', () => {
  const remove = (db: ReturnType<typeof fakeDb>) =>
    new AttendanceRecordsService(
      db.prisma as unknown as PrismaService,
    ).removeRecord(RECORD, TENANT, ACTOR, ['teacher']);

  it.each(['completed', 'submitted', 'approved'])(
    'refuses to delete a %s (committed) register and keeps the row',
    async (status) => {
      const rows = [row(status)];
      const db = fakeDb(rows);
      await expect(remove(db)).rejects.toBeInstanceOf(ConflictException);
      expect(rows).toHaveLength(1);
      expect(db.audit).toHaveLength(0);
    },
  );

  it('discards a draft register and writes the audit fact for the actor', async () => {
    const rows = [row('draft')];
    const db = fakeDb(rows);
    await expect(remove(db)).resolves.toEqual({ count: 1 });
    expect(rows).toHaveLength(0);
    expect(db.audit).toEqual([
      expect.objectContaining({
        tenant_id: TENANT,
        user_id: ACTOR,
        action: 'DELETE',
        resource_type: 'AttendanceRecord',
        resource_id: RECORD,
        status: 'success',
      }),
    ]);
  });

  it('keeps the draft when the audit insert fails (same transaction)', async () => {
    const rows = [row('draft')];
    const db = fakeDb(rows, true);
    await expect(remove(db)).rejects.toThrow('audit down');
    expect(rows).toHaveLength(1);
  });

  it('predicates tenant and school: another tenant’s draft is not deleted', async () => {
    const other = {
      ...row('draft'),
      tenant_id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    };
    const rows = [other];
    const db = fakeDb(rows);
    await expect(remove(db)).rejects.toBeInstanceOf(ConflictException);
    expect(rows).toHaveLength(1);
    expect(db.audit).toHaveLength(0);
  });
});
