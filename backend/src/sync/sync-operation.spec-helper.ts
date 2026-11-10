import { PrismaService } from '../prisma/prisma.service';

type MockModel = Record<string, jest.Mock>;
export type OperationPrismaMock = Record<string, MockModel> & {
  $transaction: jest.Mock;
};

/** Id the mock conflict store answers for a persisted conflict. */
export const STORED_CONFLICT_ID = '99999999-9999-4999-8999-999999999999';

/** A tenant-wide admin role row: authorizes every operation in every school. */
export const TENANT_WIDE_ADMIN_ROWS = [
  { role: 'admin', organization_id: null },
];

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
  return mock as unknown as PrismaService & OperationPrismaMock;
}
