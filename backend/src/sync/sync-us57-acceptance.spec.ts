import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { ConfigService } from '@nestjs/config';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { SyncOperationRecordDto } from './dto/sync-operation-record.dto';
import { SyncConflictResolutionDto } from './dto/sync-conflict-resolution.dto';
import { SyncConflictResolutionService } from './sync-conflict-resolution.service';
import { SyncController } from './sync.controller';
import { SyncDeleteAuthzService } from './sync-delete-authz.service';
import { SyncHelperService } from './sync-helper.service';
import { SyncOfflineController } from './sync-offline.controller';
import { assembleOfflinePack } from './sync-offline-pack.helper';
import { SyncOperationBatchService } from './sync-operation-batch.service';
import { semanticDigest } from './sync-operation-digest.helper';
import { SyncOperationService } from './sync-operation.service';
import { SyncOperationStatusService } from './sync-operation-status.service';
import { SyncPullCursorService } from './sync-pull-cursor.service';
import { SyncUpsertService } from './sync-upsert.service';
import {
  transactionalFixture,
  withOperationDefaults,
} from '../../test/support/sync-operation-prisma-mock';
import {
  ANY_TEACHER_CAPTURE,
  captureGrantStore,
} from '../attendance/attendance-capture-grant.spec-helper';

// US-57.2 .. US-57.7: the acceptance stories exercised through the real
// controllers and services (the per-row behaviour specs sit next to the code).

const RECORD_ID = '11111111-1111-4111-8111-111111111111';
const INTENT_ID = '33333333-3333-4333-8333-333333333333';
const CLASS_ID = '22222222-2222-4222-8222-222222222222';
const SCHOOL_A = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const RESOLUTION_INTENT = '55555555-5555-4555-8555-555555555555';
const GRADE_PAYLOAD = {
  id: RECORD_ID,
  student_id: '44444444-4444-4444-8444-444444444444',
  marks_obtained: 7,
  max_marks: 10,
};
const ATTENDANCE_PAYLOAD = {
  id: RECORD_ID,
  class_id: CLASS_ID,
  date: '2026-08-15',
  status: 'submitted',
};

function command(
  operationId: string,
  payload: Record<string, unknown>,
  overrides: Partial<SyncOperationRecordDto> = {},
): SyncOperationRecordDto {
  return {
    operation_id: operationId,
    intent_id: INTENT_ID,
    idempotency_key: 'intent-us57-0001',
    semantic_digest: semanticDigest(operationId, RECORD_ID, payload),
    sequence: 1,
    dependencies: [],
    record_id: RECORD_ID,
    base_version: '2026-11-10T09:00:00.000Z',
    payload,
    ...overrides,
  } as SyncOperationRecordDto;
}

describe('US-57.2 retain one supported authored mutation as a typed intent', () => {
  const upsert = { upsert: jest.fn() };
  const helper = { softDeleteSafe: jest.fn() };
  const authz = { assertCanDelete: jest.fn() };
  const serviceOn = (outer: ReturnType<typeof withOperationDefaults>) =>
    new SyncOperationService(
      helper as unknown as SyncHelperService,
      upsert as unknown as SyncUpsertService,
      authz as unknown as SyncDeleteAuthzService,
      outer,
    );

  beforeEach(() => jest.clearAllMocks());

  it('US-57.2: arbitrary table envelopes, credentials and a transport request_id are refused before anything is saved', async () => {
    // FR-008/FR-019 with O-53-4/DC-5: the retired generic envelope answers the single
    // registered disabled-operation response before any body is read.
    expect(() => new SyncController().refuseTableEnvelope()).toThrow(
      expect.objectContaining({ code: ErrorCode.RELEASE_OPERATION_DISABLED }),
    );
    const forged = plainToInstance(SyncOperationRecordDto, {
      ...command('attendance_records.upsert', ATTENDANCE_PAYLOAD),
      table: 'payments',
      tenant_id: 'tenant-2',
      request_id: 'transport-1',
      authorization: 'Bearer x',
    });
    const errors = await validate(forged, {
      whitelist: true,
      forbidNonWhitelisted: true,
    });
    const refused = errors.map((e) => e.property).sort();
    expect(refused).toEqual(
      expect.arrayContaining([
        'authorization',
        'request_id',
        'table',
        'tenant_id',
      ]),
    );
  });

  it('US-57.2: a generated command keeps its intent, key and digest when re-sent; a changed key is the canonical refusal', async () => {
    const { outer, inner, durable } = transactionalFixture(
      captureGrantStore(ANY_TEACHER_CAPTURE),
    );
    upsert.upsert.mockResolvedValue({ success: true, id: RECORD_ID });
    const op = command('attendance_records.upsert', ATTENDANCE_PAYLOAD);

    await serviceOn(outer).submit(op, 'user-1', 'tenant-1', ['admin']);
    expect(durable[0]).toMatchObject({
      intent_id: INTENT_ID,
      idempotency_key: 'intent-us57-0001',
      semantic_digest: op.semantic_digest,
    });

    (inner.sync_operation_intents.findFirst as jest.Mock).mockResolvedValue({
      ...durable[0],
      status: 'COMMITTED',
    });
    await expect(
      serviceOn(outer).submit(op, 'user-1', 'tenant-1', ['admin']),
    ).resolves.toEqual({ success: true });
    expect(upsert.upsert).toHaveBeenCalledTimes(1);

    const otherKey = { ...op, idempotency_key: 'intent-us57-9999' };
    await expect(
      serviceOn(outer).submit(otherKey, 'user-1', 'tenant-1', ['admin']),
    ).rejects.toMatchObject({
      response: { code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST' },
    });
  });

  it('US-57.2: a drafted grade that conflicts with a changed server assignment retains both versions and never publishes', async () => {
    const { outer } = transactionalFixture(
      captureGrantStore(ANY_TEACHER_CAPTURE),
    );
    upsert.upsert.mockRejectedValue(
      new DomainException(ErrorCode.SYNC_CONFLICT, 'assignment changed', {
        server_id: RECORD_ID,
        server_updated_at: '2026-11-10T10:00:00.000Z',
        server_record: {
          id: RECORD_ID,
          marks_obtained: 5,
          assignment_version: 2,
        },
      }),
    );

    const err = await serviceOn(outer)
      .submit(command('grades.upsert', GRADE_PAYLOAD), 'user-1', 'tenant-1', [
        'admin',
      ])
      .catch((e: unknown) => e);

    expect((err as DomainException).details).toMatchObject({
      authored_version: { payload: GRADE_PAYLOAD },
      server_version: { assignment_version: 2 },
      resolution: 'explicit_resolution_required',
    });
    expect(JSON.stringify(GRADE_PAYLOAD)).not.toMatch(/verified|published/);
  });
});

describe('US-57.3 send each intent exactly once and reconcile the unknown', () => {
  const upsert = { upsert: jest.fn() };
  const noop = {};

  function batchOn(outer: ReturnType<typeof withOperationDefaults>) {
    const operations = new SyncOperationService(
      noop as SyncHelperService,
      upsert as unknown as SyncUpsertService,
      noop as SyncDeleteAuthzService,
      outer,
    );
    return new SyncOperationBatchService(operations);
  }

  beforeEach(() => jest.clearAllMocks());

  it('US-57.3: an intent captured before a role change gets a typed UNAUTHORIZED outcome before any effect', async () => {
    const { outer, durable } = transactionalFixture(
      captureGrantStore(ANY_TEACHER_CAPTURE),
      [],
    );

    const results = await batchOn(outer).submitBatch(
      [command('attendance_records.upsert', ATTENDANCE_PAYLOAD)],
      'user-1',
      'tenant-1',
      ['teacher'],
    );

    expect(results).toEqual([
      expect.objectContaining({ intent_id: INTENT_ID, status: 'UNAUTHORIZED' }),
    ]);
    expect(upsert.upsert).not.toHaveBeenCalled();
    expect(durable).toEqual([]);
  });

  it('US-57.3: an uncertain effect is INDETERMINATE and only the authenticated status route resolves it, for its author only', async () => {
    const { outer, durable } = transactionalFixture(
      captureGrantStore(ANY_TEACHER_CAPTURE),
    );
    const batch = batchOn(outer);
    upsert.upsert.mockRejectedValueOnce(new Error('malformed proxy response'));

    const first = await batch.submitBatch(
      [command('attendance_records.upsert', ATTENDANCE_PAYLOAD)],
      'user-1',
      'tenant-1',
      ['admin'],
    );
    expect(first[0].status).toBe('INDETERMINATE');
    expect(durable).toEqual([]);

    upsert.upsert.mockResolvedValueOnce({ success: true, id: RECORD_ID });
    await batch.submitBatch(
      [command('attendance_records.upsert', ATTENDANCE_PAYLOAD)],
      'user-1',
      'tenant-1',
      ['admin'],
    );
    const statuses = new SyncOperationStatusService(
      withOperationDefaults(
        {
          ...captureGrantStore(ANY_TEACHER_CAPTURE),
          ...{
            sync_operation_intents: {
              findFirst: jest.fn(
                ({ where }: { where: { principal_id: string } }) =>
                  Promise.resolve(
                    where.principal_id === 'user-1'
                      ? {
                          status: 'COMMITTED',
                          operation_id: 'attendance_records.upsert',
                          record_id: RECORD_ID,
                        }
                      : null,
                  ),
              ),
            },
          },
        },
        [{ role: 'admin', organization_id: null }],
      ),
    );
    await expect(
      statuses.status(INTENT_ID, 'tenant-1', 'user-1'),
    ).resolves.toMatchObject({ status: 'COMMITTED' });
    await expect(
      statuses.status(INTENT_ID, 'tenant-1', 'user-2'),
    ).rejects.toMatchObject({ status: 404 });
  });
});

describe('US-57.4 pull bounded pages and checkpoint only after commit', () => {
  it('US-57.4: a pull where any table failed withholds the cursor and lastSync, so the device never checkpoints past unapplied data', async () => {
    const cursors = new SyncPullCursorService({
      get: () => 'us57-signing-fixture-01',
    } as unknown as ConfigService);
    const helper = {
      resolvePullScope: jest
        .fn()
        .mockResolvedValue({ tenantWide: false, organizationIds: [SCHOOL_A] }),
      queryTableSafe: jest
        .fn()
        .mockResolvedValueOnce([{ id: 'c1' }])
        .mockRejectedValueOnce(new Error('transient')),
      queryTombstonesSafe: jest.fn().mockResolvedValue([]),
    };
    // Feature 27 FR-010: under FIRST_SCHOOL_PORTAL_V1 the route itself is not
    // admitted and refuses before any read; the pull assembly it would run is
    // proved directly.
    const controller = new SyncOfflineController(
      helper as never,
      {} as never,
      cursors,
    );
    await expect(
      controller.getOfflinePack(
        {
          user: { sub: 'user-1', tenant_id: 'tenant-1' },
          userRoles: ['admin'],
        } as never,
        { tables: ['classes'], school_id: SCHOOL_A } as never,
      ),
    ).rejects.toMatchObject({ code: ErrorCode.RELEASE_OPERATION_DISABLED });
    expect(helper.resolvePullScope).not.toHaveBeenCalled();

    const pack = (await assembleOfflinePack(
      helper as never,
      cursors,
      { tables: ['classes', 'students'], school_id: SCHOOL_A } as never,
      'tenant-1',
      'user-1',
      ['admin'] as never,
    )) as unknown as Record<string, unknown>;

    expect(pack.partial).toBe(true);
    expect(pack.failedTables).toEqual(['students']);
    expect(pack).not.toHaveProperty('cursor');
    expect(pack).not.toHaveProperty('lastSync');
  });
});

describe('US-57.5 resolve declared conflicts without erasing evidence', () => {
  const upsert = { upsert: jest.fn() };
  const helper = { softDeleteSafe: jest.fn() };
  const authz = { assertCanDelete: jest.fn() };

  it('US-57.5: conflict, read, resolve and replay keep BOTH versions end to end; no timestamp or server-wins rule decides', async () => {
    const conflicts: Array<Record<string, unknown>> = [];
    const resolutions: Array<Record<string, unknown>> = [];
    const shared = {
      sync_conflicts: {
        createMany: jest.fn(
          ({ data }: { data: Array<Record<string, unknown>> }) => {
            for (const d of data) {
              if (!conflicts.some((c) => c.intent_id === d.intent_id)) {
                conflicts.push({
                  id: '99999999-9999-4999-8999-999999999999',
                  created_at: new Date('2026-11-10T10:00:01.000Z'),
                  ...d,
                });
              }
            }
            return Promise.resolve({ count: 1 });
          },
        ),
        findFirst: jest.fn(
          ({ where }: { where: { id?: string; intent_id?: string } }) =>
            Promise.resolve(
              conflicts.find((c) =>
                where.id ? c.id === where.id : c.intent_id === where.intent_id,
              ) ?? null,
            ),
        ),
        findFirstOrThrow: jest.fn(() => Promise.resolve(conflicts[0])),
      },
      sync_conflict_resolutions: {
        findFirst: jest.fn().mockResolvedValue(null),
        findMany: jest.fn(() => Promise.resolve(resolutions)),
        count: jest.fn(() => Promise.resolve(resolutions.length)),
        create: jest.fn(({ data }: { data: Record<string, unknown> }) => {
          const row = {
            ...data,
            created_at: new Date('2026-11-10T11:00:00.000Z'),
          };
          resolutions.push(row);
          return Promise.resolve(row);
        }),
      },
    };
    const prisma = withOperationDefaults(
      { ...captureGrantStore(ANY_TEACHER_CAPTURE), ...shared },
      [{ role: 'admin', organization_id: null }],
    );
    const operations = new SyncOperationService(
      helper as unknown as SyncHelperService,
      upsert as unknown as SyncUpsertService,
      authz as unknown as SyncDeleteAuthzService,
      prisma,
    );
    const resolver = new SyncConflictResolutionService(
      prisma,
      helper as unknown as SyncHelperService,
      upsert as unknown as SyncUpsertService,
      authz as unknown as SyncDeleteAuthzService,
    );
    upsert.upsert.mockRejectedValue(
      new DomainException(ErrorCode.SYNC_CONFLICT, 'modified', {
        server_id: RECORD_ID,
        server_updated_at: '2026-11-10T10:00:00.000Z',
        server_record: { id: RECORD_ID, status: 'excused' },
      }),
    );
    const op = command('attendance_records.upsert', ATTENDANCE_PAYLOAD);

    const conflict = await operations
      .submit(op, 'author-1', 'tenant-1', ['admin'])
      .catch((e: unknown) => e as DomainException);
    const conflictId = (conflict as DomainException).details
      ?.conflict_id as string;

    const open = await resolver.get(conflictId, 'tenant-1', 'resolver-1');
    expect(open).toMatchObject({
      state: 'OPEN',
      authored_version: { payload: ATTENDANCE_PAYLOAD },
      server_version: { status: 'excused' },
    });

    const resolved = await resolver.resolve(
      conflictId,
      {
        resolution_version: 1,
        intent_id: RESOLUTION_INTENT,
        idempotency_key: 'intent-us57-0002',
        action: 'KEEP_SERVER',
      } as SyncConflictResolutionDto,
      'resolver-1',
      'tenant-1',
    );
    expect(resolved).toMatchObject({
      authored_version: { payload: ATTENDANCE_PAYLOAD },
      server_version: { status: 'excused' },
      published: false,
    });

    // The authored version survives the resolution, and the original intent
    // replay is answered as closed instead of being applied by a timestamp.
    const after = await resolver.get(conflictId, 'tenant-1', 'resolver-1');
    expect(after).toMatchObject({ state: 'RESOLVED', resolution_version: 2 });
    expect(after.authored_version).toEqual(open.authored_version);
    await expect(
      operations.submit(op, 'author-1', 'tenant-1', ['admin']),
    ).resolves.toEqual({ success: true });
    expect(upsert.upsert).toHaveBeenCalledTimes(1);
  });
});

describe('US-57.6 repair local state and show honest sync status', () => {
  it('US-57.6: an intent that ended in a conflict stays visible to its author through the status route (409 never deletes it)', async () => {
    const prisma = withOperationDefaults(
      {
        ...captureGrantStore(ANY_TEACHER_CAPTURE),
        ...{
          sync_conflicts: {
            findFirst: jest.fn().mockResolvedValue({
              id: 'c1',
              operation_id: 'attendance_records.upsert',
              record_id: RECORD_ID,
            }),
          },
        },
      },
      [{ role: 'teacher', organization_id: SCHOOL_A }],
    );

    await expect(
      new SyncOperationStatusService(prisma).status(
        INTENT_ID,
        'tenant-1',
        'author-1',
      ),
    ).resolves.toMatchObject({ status: 'CONFLICTED', conflict_id: 'c1' });
  });
});

describe('US-57.7 unproven transports stay off', () => {
  it('US-57.7: the published API exposes no peer-to-peer, predictive-cache or guaranteed-background-delivery path', () => {
    const paths = Object.keys(
      (
        JSON.parse(
          readFileSync(resolve(process.cwd(), 'openapi.json'), 'utf8'),
        ) as { paths: Record<string, unknown> }
      ).paths,
    );
    // Token match on path-word boundaries: a substring match flagged
    // /staff/timesheets ("ti-mesh-eets") as a mesh transport.
    const offenders = paths.filter((p) =>
      /(^|[/_{}-])(peer|p2p|predictive|guaranteed|background-delivery|bluetooth|mesh)(?=$|[/_{}-])/i.test(
        p,
      ),
    );
    expect(
      [
        '/api/v1/sync/peer',
        '/api/v1/sync/mesh-relay',
        '/api/v1/p2p/{id}',
      ].filter((p) =>
        /(^|[/_{}-])(peer|p2p|predictive|guaranteed|background-delivery|bluetooth|mesh)(?=$|[/_{}-])/i.test(
          p,
        ),
      ),
    ).toHaveLength(3);
    expect(offenders).toEqual([]);
  });
});
