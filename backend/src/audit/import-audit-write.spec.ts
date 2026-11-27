import { AuditService } from './audit.service';
import { PrismaService } from '../prisma/prisma.service';
import { writeImportOutcome } from './import-audit-write.helper';

const TENANT = '10000000-0000-4000-8000-000000000001';
const USER = '20000000-0000-4000-8000-000000000001';
const JOB = '30000000-0000-4000-8000-000000000001';
const OTHER_JOB = '30000000-0000-4000-8000-000000000002';

type Row = {
  id: string;
  tenant_id: string;
  action: string;
  resource_type: string;
  resource_id: string;
  changes: unknown;
  status: string;
};

/**
 * In-memory audit_logs delegate that enforces the same natural key as the
 * migration 20261106130000 partial unique index: (tenant_id, resource_id) for
 * resource_type 'import'. A violation surfaces as Prisma's P2002. The SQL
 * predicate itself is proven in backend/test/import-audit-outcome.migration.test.mjs.
 */
function keyedAuditStore() {
  const rows: Row[] = [];
  let seq = 0;
  const audit_logs = {
    create: jest.fn(async ({ data }: { data: Omit<Row, 'id'> }) => {
      const clash =
        data.resource_type === 'import' &&
        rows.some(
          (r) =>
            r.resource_type === 'import' &&
            r.tenant_id === data.tenant_id &&
            r.resource_id === data.resource_id,
        );
      if (clash) {
        throw Object.assign(new Error('Unique constraint failed'), {
          code: 'P2002',
        });
      }
      const row = { ...data, id: `audit-${++seq}` };
      rows.push(row);
      return row;
    }),
    findFirst: jest.fn(
      async ({
        where,
      }: {
        where: {
          tenant_id: string;
          resource_type: string;
          resource_id: string;
        };
      }) =>
        rows.find(
          (r) =>
            r.tenant_id === where.tenant_id &&
            r.resource_type === where.resource_type &&
            r.resource_id === where.resource_id &&
            r.action.startsWith('import_'),
        ) ?? null,
    ),
  };
  return { prisma: { audit_logs } as unknown as PrismaService, rows };
}

const outcome = (resourceId: string) => ({
  tenantId: TENANT,
  userId: USER,
  importType: 'students',
  resourceId,
  changes: {
    import_type: 'students',
    file_name: 'roll.csv',
    records_total: 3,
    records_success: 2,
    records_failed: 1,
  },
});

describe('AuditService.recordImportOutcome retry', () => {
  it('a retried outcome returns the first row and leaves one history entry', async () => {
    const { prisma, rows } = keyedAuditStore();
    const service = new AuditService(prisma);
    const first = await service.recordImportOutcome(outcome(JOB));
    const retry = await service.recordImportOutcome(outcome(JOB));

    expect(retry.id).toBe(first.id);
    expect(rows.filter((r) => r.resource_id === JOB)).toHaveLength(1);
  });
});

describe('writeImportOutcome idempotency', () => {
  it('a retried outcome returns the first row and leaves one history entry', async () => {
    const { prisma, rows } = keyedAuditStore();
    const first = await writeImportOutcome(prisma, outcome(JOB));
    const retry = await writeImportOutcome(prisma, outcome(JOB));

    expect(retry.id).toBe(first.id);
    expect(rows.filter((r) => r.resource_id === JOB)).toHaveLength(1);
  });

  it('distinct import jobs in the same tenant each record one row', async () => {
    const { prisma, rows } = keyedAuditStore();
    await writeImportOutcome(prisma, outcome(JOB));
    await writeImportOutcome(prisma, outcome(OTHER_JOB));

    expect(rows).toHaveLength(2);
  });

  it('rethrows a unique violation when no existing row can be found', async () => {
    const prisma = {
      audit_logs: {
        create: async () => {
          throw Object.assign(new Error('Unique constraint failed'), {
            code: 'P2002',
          });
        },
        findFirst: async () => null,
      },
    } as unknown as PrismaService;

    await expect(
      writeImportOutcome(prisma, outcome(JOB)),
    ).rejects.toMatchObject({ code: 'P2002' });
  });

  it('rethrows non-unique write errors unchanged', async () => {
    const boom = new Error('connection reset');
    const findFirst = jest.fn();
    const prisma = {
      audit_logs: {
        create: async () => {
          throw boom;
        },
        findFirst,
      },
    } as unknown as PrismaService;

    await expect(writeImportOutcome(prisma, outcome(JOB))).rejects.toBe(boom);
    expect(findFirst).not.toHaveBeenCalled();
  });
});
