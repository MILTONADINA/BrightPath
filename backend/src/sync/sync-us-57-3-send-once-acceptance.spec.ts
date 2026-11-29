/**
 * US-57.3 (features/feature-57): send each intent exactly once and reconcile
 * the unknown. Acceptance criteria BP-OFFLINE-SEND-AC-001,
 * BP-BLUEPRINT-0313-R01-AC-001, BP-BLUEPRINT-0313-R02-AC-001,
 * BP-BLUEPRINT-0320-R01-AC-001 and BP-BLUEPRINT-0623-FRESH021-AC-001.
 *
 * One durable in-memory server is driven through the real
 * SyncOperationController -> SyncOperationService / SyncOperationBatchService
 * and SyncOperationStatusService. Every transaction publishes only on commit,
 * so a crash, a lost response or a mid-write failure behaves as it would on
 * Postgres. Written, not run (owner order 2026-11-10).
 */
import { NotFoundException } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { ErrorCode } from '../common/errors/error-codes';
import { SyncDeleteAuthzService } from './sync-delete-authz.service';
import { SyncHelperService } from './sync-helper.service';
import { SyncOperationService } from './sync-operation.service';
import { SyncOperationBatchService } from './sync-operation-batch.service';
import { SyncOperationStatusService } from './sync-operation-status.service';
import { SyncOperationController } from './sync-operation.controller';
import { SyncUpsertService } from './sync-upsert.service';
import { classifySyncBatchError } from './sync-operation-batch.classify';
import { SyncOperationRecordDto } from './dto/sync-operation-record.dto';
import { semanticDigest } from './sync-operation-digest.helper';
import { SYNC_OFFLINE_RELEASE_PROFILE } from './sync-offline-profile';
import { withOperationDefaults } from '../../test/support/sync-operation-prisma-mock';
import {
  ANY_TEACHER_CAPTURE,
  captureGrantStore,
} from '../attendance/attendance-capture-grant.spec-helper';

const TENANT = 'tenant-1';
const USER = 'user-1';
const SCHOOL = '88888888-8888-4888-8888-888888888888';
const CLASS_ID = '22222222-2222-4222-8222-222222222222';
const RECORD_A = '11111111-1111-4111-8111-111111111111';
const RECORD_B = '44444444-4444-4444-8444-444444444444';
const INTENT_A = '33333333-3333-4333-8333-333333333333';
const INTENT_B = '66666666-6666-4666-8666-666666666666';
const INTENT_C = '77777777-7777-4777-8777-777777777777';
const T0 = Date.UTC(2026, 10, 12, 8, 0, 0);

type Row = Record<string, unknown>;
interface Durable {
  intents: Row[];
  conflicts: Row[];
  audits: Row[];
  evidence: string[];
  versions: Record<string, string>;
}
type Mode = {
  killBeforeCommit?: boolean;
  loseAckAfterCommit?: boolean;
  failMidWrite?: boolean;
};

function payloadFor(recordId: string) {
  return {
    id: recordId,
    class_id: CLASS_ID,
    date: '2026-11-12',
    status: 'submitted',
  };
}

function intent(
  overrides: Partial<SyncOperationRecordDto> = {},
): SyncOperationRecordDto {
  const recordId = overrides.record_id ?? RECORD_A;
  const payload = payloadFor(recordId);
  return {
    operation_id: 'attendance_records.upsert',
    intent_id: INTENT_A,
    idempotency_key: `idem-${overrides.intent_id ?? INTENT_A}`,
    semantic_digest: semanticDigest(
      'attendance_records.upsert',
      recordId,
      payload,
    ),
    sequence: 1,
    dependencies: [],
    record_id: recordId,
    payload,
    ...overrides,
  } as SyncOperationRecordDto;
}

/** The same intent as a retry would carry it: a fresh transport request id. */
function withRequestId(
  dto: SyncOperationRecordDto,
  requestId: string,
): SyncOperationRecordDto {
  return { ...dto, request_id: requestId } as SyncOperationRecordDto;
}

function server() {
  let committed: Durable = {
    intents: [],
    conflicts: [],
    audits: [],
    evidence: [],
    versions: {},
  };
  let working: Durable | null = null;
  let mode: Mode = {};
  let tick = 0;
  const cur = () => working ?? committed;
  const same = (r: Row, where: Row) =>
    r.tenant_id === where.tenant_id &&
    r.intent_id === where.intent_id &&
    (where.principal_id === undefined || r.principal_id === where.principal_id);
  const insertOnce = (
    list: Row[],
    data: Row[],
    extra: () => Row = () => ({}),
  ) => {
    let count = 0;
    for (const row of data) {
      if (list.some((r) => same(r, row))) continue;
      list.push({ ...row, ...extra() });
      count += 1;
    }
    return { count };
  };

  let pendingMidWriteFailure = false;
  const upsert = {
    upsert: jest.fn(async (_table: string, payload: Row) => {
      const s = cur();
      const id = String(payload.id);
      tick += 1;
      s.versions[id] = new Date(T0 + tick * 1000).toISOString();
      s.evidence.push(id);
      if (s === working && pendingMidWriteFailure) {
        pendingMidWriteFailure = false;
        throw new Error('connection reset during the write');
      }
      return { success: true, id, updated_at: s.versions[id] };
    }),
  };

  const prisma = withOperationDefaults({
    ...captureGrantStore(ANY_TEACHER_CAPTURE),
    ...{
      sync_operation_intents: {
        findFirst: jest.fn(
          async ({ where }: { where: Row }) =>
            cur().intents.find((r) => same(r, where)) ?? null,
        ),
        createMany: jest.fn(async ({ data }: { data: Row[] }) =>
          insertOnce(cur().intents, data),
        ),
        updateMany: jest.fn(
          async ({ where, data }: { where: Row; data: Row }) => {
            const hits = cur().intents.filter(
              (r) => same(r, where) && r.status === where.status,
            );
            hits.forEach((r) => Object.assign(r, data));
            return { count: hits.length };
          },
        ),
        count: jest.fn(async ({ where }: { where: Row }) => {
          const ids = (where.intent_id as { in: string[] }).in;
          return cur().intents.filter(
            (r) =>
              r.tenant_id === where.tenant_id &&
              ids.includes(String(r.intent_id)) &&
              r.status === where.status,
          ).length;
        }),
      },
      attendance_records: {
        findFirst: jest.fn(async ({ where }: { where: Row }) => {
          const version = cur().versions[String(where.id)];
          if (where.tenant_id !== TENANT || version === undefined) return null;
          return {
            id: where.id,
            updated_at: new Date(version),
            classes: { organization_id: null },
          };
        }),
      },
      organizations: {
        findMany: captureGrantStore(ANY_TEACHER_CAPTURE).organizations.findMany,
        findFirst: jest.fn(async ({ where }: { where: Row }) =>
          where.id === SCHOOL && where.tenant_id === TENANT
            ? { id: SCHOOL }
            : null,
        ),
      },
      sync_conflicts: {
        createMany: jest.fn(async ({ data }: { data: Row[] }) =>
          insertOnce(cur().conflicts, data, () => ({
            id: `conflict-${cur().conflicts.length + 1}`,
            created_at: new Date(T0),
          })),
        ),
        findFirst: jest.fn(
          async ({ where }: { where: Row }) =>
            cur().conflicts.find((r) => same(r, where)) ?? null,
        ),
        findFirstOrThrow: jest.fn(async ({ where }: { where: Row }) => {
          const row = cur().conflicts.find((r) => same(r, where));
          if (!row) throw new Error('conflict not found');
          return row;
        }),
      },
      audit_logs: {
        create: jest.fn(async ({ data }: { data: Row }) => {
          cur().audits.push(data);
          return data;
        }),
      },
    },
  });
  prisma.$transaction.mockImplementation(
    async (work: (tx: unknown) => Promise<unknown>) => {
      const run = mode;
      mode = {};
      pendingMidWriteFailure = run.failMidWrite === true;
      working = structuredClone(committed);
      try {
        const out = await work(prisma);
        if (run.killBeforeCommit) throw new Error('process killed');
        committed = working;
        if (run.loseAckAfterCommit) throw new Error('response lost');
        return out;
      } finally {
        working = null;
        pendingMidWriteFailure = false;
      }
    },
  );

  const operations = new SyncOperationService(
    { softDeleteSafe: jest.fn() } as unknown as SyncHelperService,
    upsert as unknown as SyncUpsertService,
    { assertCanDelete: jest.fn() } as unknown as SyncDeleteAuthzService,
    prisma,
  );
  const batch = new SyncOperationBatchService(operations);
  const statuses = new SyncOperationStatusService(prisma);
  const controller = new SyncOperationController(operations, batch, statuses);
  const req = {
    user: { sub: USER, tenant_id: TENANT },
    userRoles: ['admin'],
  } as unknown as AuthenticatedRequest;

  return {
    upsert,
    state: () => committed,
    nextCall: (m: Mode) => {
      mode = m;
    },
    send: (dto: SyncOperationRecordDto) => controller.submit(req, dto),
    sendBatch: (items: SyncOperationRecordDto[]) =>
      controller.submitBatch(req, { items }),
    status: (intentId: string) => controller.status(req, { intentId }),
  };
}

describe('US-57.3 crash, lost response and authorization change never create a second effect (BP-OFFLINE-SEND-AC-001)', () => {
  it('US-57.3: a crash before the send leaves nothing on the server; status says unknown and the resend applies once', async () => {
    const s = server();
    s.nextCall({ killBeforeCommit: true });
    await expect(s.send(intent())).rejects.toThrow('process killed');

    await expect(s.status(INTENT_A)).rejects.toBeInstanceOf(NotFoundException);

    await s.send(withRequestId(intent(), 'req-2'));
    expect(s.state().intents).toHaveLength(1);
    expect(s.state().evidence).toEqual([RECORD_A]);
  });

  it('US-57.3: retries with distinct request_id values are one intent and one effect; request_id is never identity', async () => {
    const s = server();
    await s.send(withRequestId(intent(), 'req-1'));
    await s.send(withRequestId(intent(), 'req-2'));
    await s.sendBatch([withRequestId(intent(), 'req-3')]);

    expect(s.upsert.upsert).toHaveBeenCalledTimes(1);
    expect(s.state().intents).toEqual([
      expect.objectContaining({ intent_id: INTENT_A, status: 'COMMITTED' }),
    ]);
    expect(s.state().intents[0]).not.toHaveProperty('request_id');
  });

  it('US-57.3: request_id is not a property of the operation record (whitelisted DTO refuses it)', async () => {
    const dto = plainToInstance(SyncOperationRecordDto, {
      ...intent(),
      request_id: 'req-1',
    });
    const errors = await validate(dto, {
      whitelist: true,
      forbidNonWhitelisted: true,
    });
    expect(errors.map((e) => e.property)).toContain('request_id');
  });

  it('US-57.3: a lost response after commit is INDETERMINATE, never success; status resolves it and the resend adds no effect', async () => {
    const s = server();
    s.nextCall({ loseAckAfterCommit: true });

    const [item] = await s.sendBatch([intent()]);
    expect(item).toEqual({ intent_id: INTENT_A, status: 'INDETERMINATE' });

    await expect(s.status(INTENT_A)).resolves.toMatchObject({
      intent_id: INTENT_A,
      status: 'COMMITTED',
    });
    const before = structuredClone(s.state());
    await expect(s.sendBatch([intent()])).resolves.toEqual([
      { intent_id: INTENT_A, status: 'COMMITTED' },
    ]);
    expect(s.state()).toEqual(before);
  });

  it('US-57.3: a dependency failure keeps the dependent PENDING with no claim, then it commits once in order', async () => {
    const s = server();
    const parent = intent({ intent_id: INTENT_B, record_id: RECORD_B });
    const child = intent({ intent_id: INTENT_C, dependencies: [INTENT_B] });

    await expect(s.sendBatch([child])).resolves.toEqual([
      {
        intent_id: INTENT_C,
        status: 'PENDING',
        code: ErrorCode.SYNC_DEPENDENCY_MISSING,
      },
    ]);
    await expect(s.status(INTENT_C)).rejects.toBeInstanceOf(NotFoundException);

    const results = await s.sendBatch([parent, child]);
    expect(results.map((r) => r.status)).toEqual(['COMMITTED', 'COMMITTED']);
    expect(s.state().evidence).toEqual([RECORD_B, RECORD_A]);
  });

  it('US-57.3: an indeterminate partial effect graph rolls back whole; status reports no effect and the resend applies exactly once', async () => {
    const s = server();
    s.nextCall({ failMidWrite: true });

    const [item] = await s.sendBatch([intent()]);
    expect(item.status).toBe('INDETERMINATE');
    expect(s.state().evidence).toEqual([]);
    expect(s.state().intents).toEqual([]);
    expect(s.state().audits).toEqual([]);
    await expect(s.status(INTENT_A)).rejects.toBeInstanceOf(NotFoundException);

    await s.sendBatch([intent()]);
    expect(s.state().evidence).toEqual([RECORD_A]);
    expect(s.state().intents).toHaveLength(1);
  });

  it('US-57.3: the server-issued set is unchanged by every replay of the same intents', async () => {
    const s = server();
    await s.sendBatch([
      intent(),
      intent({ intent_id: INTENT_B, record_id: RECORD_B }),
    ]);
    const issued = structuredClone(s.state());

    for (let i = 0; i < 3; i += 1) {
      await s.sendBatch([
        withRequestId(
          intent({ intent_id: INTENT_B, record_id: RECORD_B }),
          `b-${i}`,
        ),
        withRequestId(intent(), `a-${i}`),
      ]);
    }

    expect(s.state()).toEqual(issued);
  });
});

describe('US-57.3 a changed role or roster yields a typed outcome before any effect (BP-BLUEPRINT-0313-R01/R02-AC-001)', () => {
  const captured = (profileVersion: number, rosterVersion?: string) => ({
    school_id: SCHOOL,
    roles: ['admin'],
    profile_version: profileVersion,
    ...(rosterVersion ? { roster_version: rosterVersion } : {}),
  });

  it('US-57.3: an intent captured under an older profile is CHANGED_AUTHORITY before any effect, and stays so on replay', async () => {
    const s = server();
    const stale = intent({
      captured_authority: captured(
        SYNC_OFFLINE_RELEASE_PROFILE.profile_version + 1,
      ),
    });

    await expect(s.sendBatch([stale])).resolves.toEqual([
      {
        intent_id: INTENT_A,
        status: 'CHANGED_AUTHORITY',
        code: ErrorCode.SYNC_AUTHORITY_CHANGED,
      },
    ]);
    await expect(s.send(stale)).rejects.toMatchObject({
      code: ErrorCode.SYNC_AUTHORITY_CHANGED,
    });
    expect(s.upsert.upsert).not.toHaveBeenCalled();
    expect(s.state().evidence).toEqual([]);
    expect(s.state().intents).toEqual([
      expect.objectContaining({ status: 'CHANGED_AUTHORITY' }),
    ]);
  });

  it('US-57.3: a roster-bound intent whose roster cannot be verified is refused before effect, never committed', async () => {
    const s = server();
    const rostered = intent({
      captured_authority: captured(
        SYNC_OFFLINE_RELEASE_PROFILE.profile_version,
        'roster-v7',
      ),
    });

    const [item] = await s.sendBatch([rostered]);
    expect(item.status).toBe('CHANGED_AUTHORITY');
    expect(s.state().evidence).toEqual([]);
  });

  it('US-57.3: committed, changed-authority and conflicted are distinguishable by authenticated status after reconnect', async () => {
    const s = server();
    await s.send(intent());
    const base = new Date(
      new Date(s.state().versions[RECORD_A]).getTime() - 60_000,
    ).toISOString();
    await s.sendBatch([
      intent({
        intent_id: INTENT_B,
        record_id: RECORD_B,
        captured_authority: captured(
          SYNC_OFFLINE_RELEASE_PROFILE.profile_version + 1,
        ),
      }),
      intent({ intent_id: INTENT_C, base_version: base }),
    ]);

    const answers = await Promise.all(
      [INTENT_A, INTENT_B, INTENT_C].map((id) => s.status(id)),
    );
    expect(answers.map((a) => a.status)).toEqual([
      'COMMITTED',
      'CHANGED_AUTHORITY',
      'CONFLICTED',
    ]);
    expect(answers[2].conflict_id).toBeDefined();
    expect(s.state().evidence).toEqual([RECORD_A]);
  });
});

describe('US-57.3 an uncertain effect stays indeterminate until authenticated status resolves it (BP-BLUEPRINT-0320-R01-AC-001)', () => {
  it('US-57.3: a malformed proxy answer or dropped connection classifies as INDETERMINATE, never committed or rejected', () => {
    expect(
      classifySyncBatchError(new SyntaxError('Unexpected token <')),
    ).toEqual({
      status: 'INDETERMINATE',
    });
    expect(classifySyncBatchError(new Error('socket hang up'))).toEqual({
      status: 'INDETERMINATE',
    });
  });

  it('US-57.3: status answers only the intent principal and tenant from the verified session; anyone else gets the identical 404', async () => {
    const statuses = new SyncOperationStatusService(
      withOperationDefaults({
        ...captureGrantStore(ANY_TEACHER_CAPTURE),
        ...{
          sync_operation_intents: {
            findFirst: jest.fn(async ({ where }: { where: Row }) =>
              where.principal_id === USER && where.tenant_id === TENANT
                ? { status: 'COMMITTED', operation_id: 'x', record_id: 'y' }
                : null,
            ),
          },
        },
      }),
    );

    await expect(
      statuses.status(INTENT_A, TENANT, 'user-2'),
    ).rejects.toBeInstanceOf(NotFoundException);
    await expect(
      statuses.status(INTENT_A, 'tenant-2', USER),
    ).rejects.toBeInstanceOf(NotFoundException);
    await expect(
      statuses.status(INTENT_A, TENANT, USER),
    ).resolves.toMatchObject({
      status: 'COMMITTED',
    });
  });
});
