/**
 * FR-014 (BP-OFFLINE-SEND-001), features/feature-57: authoring a log under an
 * admitted queue/key/schema limit and killing before/after local commit and
 * server acknowledgement MUST leave exactly one visible allowed intent (or a
 * refusal before "saved"); duplicate or out-of-order sync MUST return the same
 * version or an explicit conflict, never duplicate work evidence; a lost
 * device before sync MUST be answered by the measured unsynced-data RPO.
 *
 * The existing sync-attendance-kill-matrix.spec.ts proves the kill points on
 * the attendance runner. This file proves them on the intent path a device
 * actually uses: POST /sync/intents -> SyncOperationService.submit, keyed by
 * intent_id, over a durable store whose transaction publishes only on commit.
 * The device-side half (local commit before "saved", RPO disclosure) lives in
 * apps/flutter (fr007 / fr024 tests). Written, not run (owner order 2026-11-10).
 */
import { ConflictException } from '@nestjs/common';
import { ErrorCode } from '../common/errors/error-codes';
import { SyncDeleteAuthzService } from './sync-delete-authz.service';
import { SyncHelperService } from './sync-helper.service';
import { SyncOperationService } from './sync-operation.service';
import { SyncUpsertService } from './sync-upsert.service';
import { SyncOperationRecordDto } from './dto/sync-operation-record.dto';
import { semanticDigest } from './sync-operation-digest.helper';
import { SYNC_OPERATION_JOURNEYS } from './sync-operation-journey';
import { withOperationDefaults } from '../../test/support/sync-operation-prisma-mock';
import {
  ANY_TEACHER_CAPTURE,
  captureGrantStore,
} from '../attendance/attendance-capture-grant.spec-helper';

const TENANT = 'tenant-1';
const USER = 'user-1';
const CLASS_ID = '22222222-2222-4222-8222-222222222222';
const STUDENT = '55555555-5555-4555-8555-555555555555';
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
  /** Work evidence: one entry per applied attendance write. */
  evidence: Array<{ record_id: string; status: unknown }>;
  /** Server version (updated_at) of each attendance record. */
  versions: Record<string, string>;
}
type Mode = { killBeforeCommit?: boolean; loseAckAfterCommit?: boolean };

function payloadFor(recordId: string, status = 'absent') {
  return {
    id: recordId,
    class_id: CLASS_ID,
    date: '2026-11-12',
    status: 'submitted',
    entries: [{ student_id: STUDENT, status }],
  };
}

function intent(
  overrides: Partial<SyncOperationRecordDto> & { entryStatus?: string } = {},
): SyncOperationRecordDto {
  const { entryStatus, ...rest } = overrides;
  const recordId = rest.record_id ?? RECORD_A;
  const payload = payloadFor(recordId, entryStatus);
  return {
    operation_id: 'attendance_records.upsert',
    intent_id: INTENT_A,
    idempotency_key: `idem-${rest.intent_id ?? INTENT_A}`,
    semantic_digest: semanticDigest(
      'attendance_records.upsert',
      recordId,
      payload,
    ),
    sequence: 1,
    dependencies: [],
    record_id: recordId,
    payload,
    ...rest,
  } as SyncOperationRecordDto;
}

/**
 * A server whose durable state survives a simulated process death. Each
 * transaction works on a copy published only on commit: a kill before commit
 * leaves nothing; a lost acknowledgement leaves the committed state behind.
 */
function server() {
  let committed: Durable = {
    intents: [],
    conflicts: [],
    audits: [],
    evidence: [],
    versions: {},
  };
  let working: Durable | null = null;
  let tick = 0;
  let mode: Mode = {};
  const cur = () => working ?? committed;
  const same = (r: Row, where: Row) =>
    r.tenant_id === where.tenant_id &&
    r.intent_id === where.intent_id &&
    (where.principal_id === undefined || r.principal_id === where.principal_id);

  const upsert = {
    upsert: jest.fn(async (_table: string, payload: Row) => {
      const s = cur();
      tick += 1;
      const version = new Date(T0 + tick * 1000).toISOString();
      const id = String(payload.id);
      const created = s.versions[id] === undefined;
      s.versions[id] = version;
      s.evidence.push({ record_id: id, status: payload.status });
      return { success: true, id, created, updated_at: version };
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
        createMany: jest.fn(async ({ data }: { data: Row[] }) => {
          const s = cur();
          let count = 0;
          for (const row of data) {
            if (s.intents.some((r) => same(r, row))) continue;
            s.intents.push({ ...row });
            count += 1;
          }
          return { count };
        }),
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
      sync_conflicts: {
        createMany: jest.fn(async ({ data }: { data: Row[] }) => {
          const s = cur();
          let count = 0;
          for (const row of data) {
            if (s.conflicts.some((r) => same(r, row))) continue;
            s.conflicts.push({
              ...row,
              id: `conflict-${s.conflicts.length + 1}`,
              created_at: new Date(T0),
            });
            count += 1;
          }
          return { count };
        }),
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
      working = structuredClone(committed);
      try {
        const out = await work(prisma);
        if (run.killBeforeCommit) {
          throw new Error('process killed before commit');
        }
        committed = working;
        if (run.loseAckAfterCommit) {
          throw new Error('acknowledgement lost after commit');
        }
        return out;
      } finally {
        working = null;
      }
    },
  );

  const service = new SyncOperationService(
    { softDeleteSafe: jest.fn() } as unknown as SyncHelperService,
    upsert as unknown as SyncUpsertService,
    { assertCanDelete: jest.fn() } as unknown as SyncDeleteAuthzService,
    prisma,
  );
  return {
    upsert,
    state: () => committed,
    nextCall: (m: Mode) => {
      mode = m;
    },
    send: (dto: SyncOperationRecordDto) =>
      service.submit(dto, USER, TENANT, ['admin']),
  };
}

describe('FR-014 an attendance log is admitted under its queue, key and schema limits', () => {
  it('FR-014: the attendance journey names a positive queue bound, a schema version and a reset contract', () => {
    const journey = SYNC_OPERATION_JOURNEYS['attendance_records.upsert'];
    expect(journey.queue_bound).toBeGreaterThan(0);
    expect(journey.schema_version).toBeGreaterThanOrEqual(1);
    expect(journey.reset_behaviour).toBeTruthy();
  });
});

describe('FR-014 kill points on the intent path leave exactly one intent and one effect', () => {
  it('FR-014: a kill before the server commit leaves no intent and no evidence; the retry applies it once', async () => {
    const s = server();
    s.nextCall({ killBeforeCommit: true });

    await expect(s.send(intent())).rejects.toThrow('killed before commit');
    expect(s.state().intents).toEqual([]);
    expect(s.state().evidence).toEqual([]);
    expect(s.state().audits).toEqual([]);

    await expect(s.send(intent())).resolves.toMatchObject({ success: true });
    expect(s.state().intents).toEqual([
      expect.objectContaining({ intent_id: INTENT_A, status: 'COMMITTED' }),
    ]);
    expect(s.state().evidence).toHaveLength(1);
    expect(s.state().audits).toHaveLength(1);
  });

  it('FR-014: a lost acknowledgement after commit keeps one intent; the same-intent retry adds no evidence', async () => {
    const s = server();
    s.nextCall({ loseAckAfterCommit: true });

    await expect(s.send(intent())).rejects.toThrow('acknowledgement lost');
    expect(s.state().intents).toEqual([
      expect.objectContaining({ intent_id: INTENT_A, status: 'COMMITTED' }),
    ]);
    const versionAfterCommit = s.state().versions[RECORD_A];

    await expect(s.send(intent())).resolves.toEqual({ success: true });
    expect(s.upsert.upsert).toHaveBeenCalledTimes(1);
    expect(s.state().intents).toHaveLength(1);
    expect(s.state().evidence).toHaveLength(1);
    expect(s.state().audits).toHaveLength(1);
    expect(s.state().versions[RECORD_A]).toBe(versionAfterCommit);
  });

  it('FR-014: a duplicated sync of a committed intent returns the same version and no second evidence', async () => {
    const s = server();
    await s.send(intent());
    const before = structuredClone(s.state());

    await expect(s.send(intent())).resolves.toEqual({ success: true });
    await expect(s.send(intent())).resolves.toEqual({ success: true });

    expect(s.state()).toEqual(before);
  });

  it('FR-014: a duplicate update authored against the current base is applied once; its replay keeps that version', async () => {
    const s = server();
    await s.send(intent());
    const base = s.state().versions[RECORD_A];
    const update = intent({
      intent_id: INTENT_B,
      idempotency_key: 'idem-update-0001',
      base_version: base,
      entryStatus: 'late',
    });

    await s.send(update);
    const updatedVersion = s.state().versions[RECORD_A];
    expect(updatedVersion).not.toBe(base);
    await expect(s.send(update)).resolves.toEqual({ success: true });

    expect(s.state().versions[RECORD_A]).toBe(updatedVersion);
    expect(s.state().evidence).toHaveLength(2);
  });

  it('FR-014: an out-of-order intent authored on an older base is an explicit, retained conflict, never a write', async () => {
    const s = server();
    await s.send(intent());
    const older = new Date(
      new Date(s.state().versions[RECORD_A]).getTime() - 60_000,
    ).toISOString();
    const late = intent({
      intent_id: INTENT_C,
      idempotency_key: 'idem-late-00001',
      base_version: older,
      entryStatus: 'present',
    });

    const first = await s.send(late).catch((e: unknown) => e);
    expect(first).toMatchObject({
      code: ErrorCode.SYNC_CONFLICT,
      details: expect.objectContaining({
        intent_id: INTENT_C,
        resolution: 'explicit_resolution_required',
        authored_version: expect.objectContaining({ base_version: older }),
      }),
    });
    // The duplicate of the late intent answers the SAME stored conflict.
    const second = await s.send(late).catch((e: unknown) => e);
    expect(second).toMatchObject({ code: ErrorCode.SYNC_CONFLICT });
    expect((second as { details: Row }).details.conflict_id).toBe(
      (first as { details: Row }).details.conflict_id,
    );

    expect(s.state().conflicts).toHaveLength(1);
    expect(s.state().evidence).toHaveLength(1);
    expect(s.state().intents.filter((r) => r.intent_id === INTENT_C)).toEqual(
      [],
    );
  });

  it('FR-014: a dependent arriving before its dependency is deferred with no claim, then applied in order', async () => {
    const s = server();
    const parent = intent({ record_id: RECORD_B, intent_id: INTENT_B });
    const child = intent({
      intent_id: INTENT_C,
      idempotency_key: 'idem-child-0001',
      dependencies: [INTENT_B],
    });

    await expect(s.send(child)).rejects.toMatchObject({
      code: ErrorCode.SYNC_DEPENDENCY_MISSING,
    });
    expect(s.state().intents).toEqual([]);
    expect(s.state().evidence).toEqual([]);

    await s.send(parent);
    await s.send(child);
    expect(s.state().evidence.map((e) => e.record_id)).toEqual([
      RECORD_B,
      RECORD_A,
    ]);
    expect(s.state().intents).toHaveLength(2);
  });

  it('FR-014: an update with no base on an existing record is refused before any claim (refusal, not a silent save)', async () => {
    const s = server();
    await s.send(intent());

    await expect(
      s.send(
        intent({ intent_id: INTENT_B, idempotency_key: 'idem-nobase-001' }),
      ),
    ).rejects.toMatchObject({ code: ErrorCode.SYNC_BASE_VERSION_REQUIRED });
    expect(s.state().intents).toHaveLength(1);
    expect(s.state().evidence).toHaveLength(1);
  });

  it('FR-014: the same intent id carrying different content is refused and adds no evidence', async () => {
    const s = server();
    await s.send(intent());

    const altered = await s
      .send(intent({ entryStatus: 'present' }))
      .catch((e: unknown) => e);
    expect(altered).toBeInstanceOf(ConflictException);
    expect((altered as ConflictException).getResponse()).toMatchObject({
      code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
    });
    expect(s.state().evidence).toHaveLength(1);
  });
});
