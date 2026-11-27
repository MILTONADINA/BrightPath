/**
 * Test-only Prisma mock for the sync operation path. It lives under
 * backend/test (outside src and the production build) because it is jest
 * infrastructure: the behaviour it stands in for is wired in src/sync —
 * persisted conflicts in sync-conflict-store.helper.ts behind
 * GET /sync/conflicts/:conflictId, and the one-transaction intent claim plus
 * write in sync-operation.service.ts behind POST /sync/operations.
 */
import { PrismaService } from '../../src/prisma/prisma.service';

type MockModel = Record<string, jest.Mock>;
export type OperationPrismaMock = Record<string, MockModel> & {
  $transaction: jest.Mock;
};

/** Narrows the assembled mock to the client shape the services accept. */
function isOperationPrisma(
  value: unknown,
): value is PrismaService & OperationPrismaMock {
  return (
    typeof value === 'object' &&
    value !== null &&
    '$transaction' in value &&
    typeof value.$transaction === 'function'
  );
}

/** Id the mock conflict store answers for a persisted conflict. */
export const STORED_CONFLICT_ID = '99999999-9999-4999-8999-999999999999';

/** A tenant-wide admin role row: authorizes every operation in every school. */
const TENANT_WIDE_ADMIN_ROWS = [{ role: 'admin', organization_id: null }];

/** The spec's own model mocks, when it supplied any for this name. */
function modelOverrides(value: unknown): MockModel {
  return typeof value === 'object' && value !== null ? { ...value } : {};
}

function model(overrides: MockModel = {}): MockModel {
  return {
    findFirst: jest.fn().mockResolvedValue(null),
    findMany: jest.fn().mockResolvedValue([]),
    findFirstOrThrow: jest.fn().mockResolvedValue(null),
    count: jest.fn().mockResolvedValue(0),
    create: jest.fn().mockResolvedValue({}),
    createMany: jest.fn().mockResolvedValue({ count: 1 }),
    updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    ...overrides,
  };
}

/**
 * Completes a hand-built Prisma mock with everything the sync operation path
 * now touches (actor school scope, the record-school reads, the conflict and
 * audit tables) and a `$transaction` that runs the callback on a client sharing the SAME model
 * mocks, so the recorded calls stay visible to the assertions.
 * Models the spec already supplies are never replaced.
 */
export function withOperationDefaults(
  base: Record<string, unknown> = {},
  roleRows: ReadonlyArray<{
    role: string;
    organization_id: string | null;
  }> = TENANT_WIDE_ADMIN_ROWS,
): PrismaService & OperationPrismaMock {
  const mock: Record<string, unknown> = { ...base };
  const defaults: Record<string, MockModel> = {
    user_roles: model({ findMany: jest.fn().mockResolvedValue(roleRows) }),
    classes: model(),
    class_sections: model(),
    students: model(),
    attendance_records: model(),
    grades: model(),
    clinic_visits: model(),
    security_rounds: model(),
    sync_operation_intents: model(),
    sync_conflicts: model({
      findFirstOrThrow: jest.fn().mockResolvedValue({ id: STORED_CONFLICT_ID }),
    }),
    sync_conflict_resolutions: model(),
    audit_logs: model(),
  };
  for (const [name, fns] of Object.entries(defaults)) {
    mock[name] = { ...fns, ...modelOverrides(base[name]) };
  }
  // Like Prisma's interactive client, the transaction client has no
  // `$transaction`: nested units of work must join the outer transaction.
  const tx: Record<string, unknown> = { ...mock };
  mock.$transaction = jest.fn((work: (client: unknown) => Promise<unknown>) =>
    work(tx),
  );
  if (!isOperationPrisma(mock)) {
    throw new Error('operation prisma mock is missing $transaction');
  }
  return mock;
}

type Row = Record<string, unknown>;

/**
 * An outer client whose `$transaction` hands the work a SEPARATE transaction
 * client with a durable row store that is discarded on rollback, so a claim
 * that escaped the transaction would still be visible afterwards.
 */
export function transactionalFixture(
  extra: Record<string, unknown> = {},
  roleRows?: Array<{ role: string; organization_id: string | null }>,
) {
  const durable: Row[] = [];
  const audits: Row[] = [];
  const models = {
    sync_operation_intents: {
      findFirst: jest.fn().mockResolvedValue(null),
      createMany: jest.fn(({ data }: { data: Row[] }) => {
        durable.push(...data.map((d) => ({ ...d })));
        return Promise.resolve({ count: data.length });
      }),
      updateMany: jest.fn(() => {
        for (const row of durable) row.status = 'COMMITTED';
        return Promise.resolve({ count: durable.length });
      }),
    },
    audit_logs: {
      create: jest.fn(({ data }: { data: Row }) => {
        audits.push(data);
        return Promise.resolve(data);
      }),
    },
    ...extra,
  };
  // Both clients write to the SAME durable store: a claim or audit row made
  // through the wrong (outer) client would survive the rollback below and fail
  // the assertions, instead of passing vacuously.
  const inner = withOperationDefaults(models, roleRows);
  const escaped = () => {
    throw new Error('write escaped the transaction onto the outer client');
  };
  const outer = withOperationDefaults(
    {
      ...models,
      sync_operation_intents: {
        ...models.sync_operation_intents,
        createMany: jest.fn(escaped),
        updateMany: jest.fn(escaped),
      },
      audit_logs: { create: jest.fn(escaped) },
    },
    roleRows,
  );
  outer.$transaction.mockImplementation(
    async (work: (tx: unknown) => Promise<unknown>) => {
      const rows = durable.length;
      const auditRows = audits.length;
      try {
        return await work(inner);
      } catch (err) {
        durable.length = rows;
        audits.length = auditRows;
        throw err;
      }
    },
  );
  return { outer, inner, durable, audits };
}
