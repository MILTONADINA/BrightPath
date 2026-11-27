import { AuditService } from '../audit/audit.service';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import { SyncPushClinicVisitDto } from './dto/sync-push-clinic.dto';
import { upsertClinicVisit } from './sync-clinic.runner';
import { timestampMatchesVersion } from '../common/timestamp-version';

type Visit = {
  id: string;
  tenant_id: string;
  student_id: string;
  complaint: string;
  diagnosis: string;
  updated_at: Date;
};

function deferred() {
  let resolve!: () => void;
  const promise = new Promise<void>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

describe('upsertClinicVisit optimistic concurrency', () => {
  const TENANT = '11111111-1111-4111-8111-111111111111';
  const OTHER_TENANT = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  const USER = '22222222-2222-4222-8222-222222222222';
  const STUDENT = '33333333-3333-4333-8333-333333333333';
  const VISIT = '44444444-4444-4444-8444-444444444444';
  const BASE = new Date('2026-08-14T08:00:00.000Z');

  function statefulPrisma(forceConcurrentReads = false) {
    const rows: Visit[] = [
      {
        id: VISIT,
        tenant_id: TENANT,
        student_id: STUDENT,
        complaint: 'headache',
        diagnosis: 'ORIGINAL-DIAGNOSIS',
        updated_at: new Date(BASE),
      },
      {
        id: VISIT,
        tenant_id: OTHER_TENANT,
        student_id: STUDENT,
        complaint: 'other tenant visit',
        diagnosis: 'OTHER-TENANT-DIAGNOSIS',
        updated_at: new Date(BASE),
      },
    ];
    const bothRead = deferred();
    const writerACommitted = deferred();
    let initialReadCount = 0;

    const findRow = (where: Record<string, unknown>) =>
      rows.find(
        (row) =>
          row.id === where.id &&
          (where.tenant_id === undefined || row.tenant_id === where.tenant_id),
      );
    const apply = (row: Visit, data: Record<string, unknown>) => {
      Object.assign(row, data);
      return { ...row };
    };
    const orderWriters = async (data: Record<string, unknown>) => {
      if (data.diagnosis === 'WRITER-B-DIAGNOSIS') {
        await writerACommitted.promise;
      }
    };
    const signalWriterA = (data: Record<string, unknown>) => {
      if (data.diagnosis === 'WRITER-A-DIAGNOSIS') writerACommitted.resolve();
    };

    const clinicVisits = {
      findFirst: jest.fn(
        async ({ where }: { where: Record<string, unknown> }) => {
          const row = findRow(where);
          if (
            forceConcurrentReads &&
            row?.tenant_id === TENANT &&
            initialReadCount < 2
          ) {
            initialReadCount += 1;
            if (initialReadCount === 2) bothRead.resolve();
            await bothRead.promise;
          }
          return row ? { ...row } : null;
        },
      ),
      update: jest.fn(
        async ({
          where,
          data,
        }: {
          where: Record<string, unknown>;
          data: Record<string, unknown>;
        }) => {
          await orderWriters(data);
          const row = findRow(where);
          if (!row) throw new Error('row not found');
          const persisted = apply(row, data);
          signalWriterA(data);
          return persisted;
        },
      ),
      updateManyAndReturn: jest.fn(
        async ({
          where,
          data,
        }: {
          where: Record<string, unknown>;
          data: Record<string, unknown>;
        }) => {
          await orderWriters(data);
          const row = findRow(where);
          if (
            !row ||
            (where.updated_at !== undefined &&
              !timestampMatchesVersion(row.updated_at, where.updated_at))
          ) {
            return [];
          }
          const persisted = apply(row, data);
          signalWriterA(data);
          return [persisted];
        },
      ),
      create: jest.fn(),
    };
    const prisma = {
      students: { findFirst: jest.fn().mockResolvedValue({ id: STUDENT }) },
      clinic_visits: clinicVisits,
    } as unknown as PrismaService;

    return {
      prisma,
      rows,
      tenantRow: () => rows.find((row) => row.tenant_id === TENANT)!,
      otherTenantRow: () => rows.find((row) => row.tenant_id === OTHER_TENANT)!,
    };
  }

  const dto = (diagnosis: string, base: Date): SyncPushClinicVisitDto =>
    ({
      id: VISIT,
      student_id: STUDENT,
      complaint: 'headache',
      visit_date: '2026-06-04',
      diagnosis,
      _base_updated_at: base.toISOString(),
    }) as SyncPushClinicVisitDto;

  const run = (prisma: PrismaService, diagnosis: string, base: Date) =>
    upsertClinicVisit(
      prisma,
      { log: jest.fn() } as unknown as AuditService,
      dto(diagnosis, base),
      USER,
      TENANT,
    );

  it('rejects writer B after both writers read T and preserves writer A medical content', async () => {
    const db = statefulPrisma(true);

    const [writerA, writerB] = await Promise.allSettled([
      run(db.prisma, 'WRITER-A-DIAGNOSIS', BASE),
      run(db.prisma, 'WRITER-B-DIAGNOSIS', BASE),
    ]);

    expect(writerA.status).toBe('fulfilled');
    expect(writerB).toMatchObject({
      status: 'rejected',
      reason: { code: ErrorCode.SYNC_CONFLICT },
    });
    expect(db.rows).toHaveLength(2);
    expect(db.tenantRow()).toMatchObject({
      diagnosis: 'WRITER-A-DIAGNOSIS',
      complaint: 'headache',
    });
    expect(db.otherTenantRow()).toMatchObject({
      diagnosis: 'OTHER-TENANT-DIAGNOSIS',
      complaint: 'other tenant visit',
    });
  });

  it('allows an ordinary edit, a sequential correction, and a genuine retry with the new base', async () => {
    const db = statefulPrisma();

    const first = await run(db.prisma, 'WRITER-A-DIAGNOSIS', BASE);
    expect(db.tenantRow().diagnosis).toBe('WRITER-A-DIAGNOSIS');
    expect(db.rows).toHaveLength(2);

    const second = await run(
      db.prisma,
      'WRITER-B-SEQUENTIAL-DIAGNOSIS',
      new Date(first.server_updated_at),
    );
    expect(second.created).toBe(false);
    expect(db.tenantRow()).toMatchObject({
      diagnosis: 'WRITER-B-SEQUENTIAL-DIAGNOSIS',
      complaint: 'headache',
    });

    const retry = await run(
      db.prisma,
      'WRITER-B-RETRY-DIAGNOSIS',
      new Date(second.server_updated_at),
    );
    expect(retry.created).toBe(false);
    expect(db.tenantRow().diagnosis).toBe('WRITER-B-RETRY-DIAGNOSIS');
    expect(db.otherTenantRow().diagnosis).toBe('OTHER-TENANT-DIAGNOSIS');
    expect(db.rows).toHaveLength(2);
  });
});
