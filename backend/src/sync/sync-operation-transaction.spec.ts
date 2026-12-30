import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { SyncDeleteAuthzService } from './sync-delete-authz.service';
import { SyncHelperService } from './sync-helper.service';
import { SyncOperationService } from './sync-operation.service';
import { SyncUpsertService } from './sync-upsert.service';
import { SyncOperationRecordDto } from './dto/sync-operation-record.dto';
import { semanticDigest } from './sync-operation-digest.helper';
import {
  STORED_CONFLICT_ID,
  transactionalFixture,
  withOperationDefaults,
} from '../../test/support/sync-operation-prisma-mock';
import {
  ANY_TEACHER_CAPTURE,
  captureGrantStore,
} from '../attendance/attendance-capture-grant.spec-helper';

// FR-011 / CTO 09:18: the intent claim and the write are ONE transaction
// (durable ZERO_OR_ONE). A crash leaves nothing pending to re-apply.
// FR-021: a conflict is persisted as one record retaining both versions.

const RECORD_ID = '11111111-1111-4111-8111-111111111111';
const INTENT_ID = '33333333-3333-4333-8333-333333333333';
const CLASS_ID = '22222222-2222-4222-8222-222222222222';
const PAYLOAD = {
  id: RECORD_ID,
  class_id: CLASS_ID,
  date: '2026-08-15',
  status: 'submitted',
};

function operation(
  overrides: Partial<SyncOperationRecordDto> = {},
): SyncOperationRecordDto {
  return {
    operation_id: 'attendance_records.upsert',
    intent_id: INTENT_ID,
    idempotency_key: 'intent-transaction-01',
    semantic_digest: semanticDigest(
      'attendance_records.upsert',
      RECORD_ID,
      PAYLOAD,
    ),
    sequence: 1,
    dependencies: [],
    record_id: RECORD_ID,
    payload: PAYLOAD,
    ...overrides,
  } as SyncOperationRecordDto;
}

describe('FR-011 intent claim and write share one transaction', () => {
  const upsert = { upsert: jest.fn() };
  const helper = { softDeleteSafe: jest.fn() };
  const authz = { assertCanDelete: jest.fn() };

  function serviceFor(outer: ReturnType<typeof withOperationDefaults>) {
    return new SyncOperationService(
      helper as unknown as SyncHelperService,
      upsert as unknown as SyncUpsertService,
      authz as unknown as SyncDeleteAuthzService,
      outer,
    );
  }

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('FR-011: a write that fails rolls the claim back, leaving no PENDING intent', async () => {
    const { outer, durable } = transactionalFixture(
      captureGrantStore(ANY_TEACHER_CAPTURE),
    );
    upsert.upsert.mockRejectedValue(new Error('connection dropped'));

    await expect(
      serviceFor(outer).submit(operation(), 'user-1', 'tenant-1', ['admin']),
    ).rejects.toThrow('connection dropped');

    expect(durable).toEqual([]);
    expect(durable.filter((r) => r.status === 'PENDING')).toHaveLength(0);
  });

  it('FR-011: the claim, the write, the commit and the audit row all run on the transaction client, not the outer client', async () => {
    const { outer, inner, durable, audits } = transactionalFixture(
      captureGrantStore(ANY_TEACHER_CAPTURE),
    );
    upsert.upsert.mockResolvedValue({ success: true, id: RECORD_ID });

    await serviceFor(outer).submit(operation(), 'user-1', 'tenant-1', [
      'admin',
    ]);

    // The domain write receives the transaction client as its database.
    expect(upsert.upsert.mock.calls[0][5]).toBe(inner);
    expect(upsert.upsert.mock.calls[0][5]).not.toBe(outer);
    expect(outer.sync_operation_intents.createMany).not.toHaveBeenCalled();
    expect(inner.sync_operation_intents.createMany).toHaveBeenCalledTimes(1);
    expect(durable).toEqual([
      expect.objectContaining({
        tenant_id: 'tenant-1',
        intent_id: INTENT_ID,
        principal_id: 'user-1',
        status: 'COMMITTED',
      }),
    ]);
    expect(audits).toEqual([
      expect.objectContaining({
        tenant_id: 'tenant-1',
        user_id: 'user-1',
        action: 'sync.operation.commit',
        changes: expect.objectContaining({ intent_id: INTENT_ID }),
      }),
    ]);
  });

  it('FR-011: the audit row rolls back with a failed write (no audit for an effect that did not happen)', async () => {
    const { outer, audits } = transactionalFixture(
      captureGrantStore(ANY_TEACHER_CAPTURE),
    );
    upsert.upsert.mockRejectedValue(new Error('boom'));

    await serviceFor(outer)
      .submit(operation(), 'user-1', 'tenant-1', ['admin'])
      .catch(() => undefined);

    expect(audits).toEqual([]);
  });

  it('FR-011: the intent carries the server-derived principal and the leaf school of its target', async () => {
    const { outer, durable } = transactionalFixture({
      ...captureGrantStore(ANY_TEACHER_CAPTURE),
      ...{
        classes: {
          findFirst: jest.fn().mockResolvedValue({
            organization_id: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
          }),
        },
      },
    });
    upsert.upsert.mockResolvedValue({ success: true, id: RECORD_ID });

    await serviceFor(outer).submit(operation(), 'user-1', 'tenant-1', [
      'admin',
    ]);

    expect(durable[0]).toMatchObject({
      principal_id: 'user-1',
      organization_id: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
    });
  });
});

describe('FR-021 a conflict is persisted once, retaining both versions', () => {
  const upsert = { upsert: jest.fn() };
  const helper = { softDeleteSafe: jest.fn() };
  const authz = { assertCanDelete: jest.fn() };

  const serverRow = { id: RECORD_ID, status: 'excused' };
  const conflict = () =>
    new DomainException(ErrorCode.SYNC_CONFLICT, 'Record was modified', {
      server_id: RECORD_ID,
      server_updated_at: '2026-11-10T10:00:00.000Z',
      server_record: serverRow,
    });

  beforeEach(() => jest.clearAllMocks());

  it('FR-021: the conflicted operation stores one append-only conflict with the authored and server versions and no committed intent', async () => {
    const { outer, inner, durable } = transactionalFixture(
      captureGrantStore(ANY_TEACHER_CAPTURE),
    );
    upsert.upsert.mockRejectedValue(conflict());
    const service = new SyncOperationService(
      helper as unknown as SyncHelperService,
      upsert as unknown as SyncUpsertService,
      authz as unknown as SyncDeleteAuthzService,
      outer,
    );

    const err = await service
      .submit(
        operation({ base_version: '2026-11-10T09:00:00.000Z' }),
        'user-1',
        'tenant-1',
        ['admin'],
      )
      .catch((e: unknown) => e);

    expect(durable).toEqual([]);
    // Stored through the outer client, after the operation transaction rolled back.
    expect(inner.sync_conflicts.createMany).not.toHaveBeenCalled();
    expect(outer.sync_conflicts.createMany).toHaveBeenCalledWith({
      data: [
        expect.objectContaining({
          tenant_id: 'tenant-1',
          principal_id: 'user-1',
          intent_id: INTENT_ID,
          operation_id: 'attendance_records.upsert',
          conflict_class: 'ATTENDANCE_REGISTER',
          authored_version: {
            base_version: '2026-11-10T09:00:00.000Z',
            payload: PAYLOAD,
          },
          server_version: serverRow,
        }),
      ],
      skipDuplicates: true,
    });
    expect((err as DomainException).details).toMatchObject({
      conflict_id: STORED_CONFLICT_ID,
      resolution_version: 1,
      authored_version: { payload: PAYLOAD },
      server_version: serverRow,
    });
  });

  it('FR-021: a replay of a conflicted intent answers the stored conflict and never writes again', async () => {
    const { outer } = transactionalFixture(
      captureGrantStore(ANY_TEACHER_CAPTURE),
    );
    (outer.sync_conflicts.findFirst as jest.Mock).mockResolvedValue({
      id: STORED_CONFLICT_ID,
      tenant_id: 'tenant-1',
      principal_id: 'user-1',
      operation_id: 'attendance_records.upsert',
      record_id: RECORD_ID,
      authored_version: { base_version: null, payload: PAYLOAD },
      server_version: serverRow,
      server_updated_at: new Date('2026-11-10T10:00:00.000Z'),
    });
    const service = new SyncOperationService(
      helper as unknown as SyncHelperService,
      upsert as unknown as SyncUpsertService,
      authz as unknown as SyncDeleteAuthzService,
      outer,
    );

    const err = await service
      .submit(operation(), 'user-1', 'tenant-1', ['admin'])
      .catch((e: unknown) => e);

    expect((err as DomainException).code).toBe(ErrorCode.SYNC_CONFLICT);
    expect((err as DomainException).details).toMatchObject({
      conflict_id: STORED_CONFLICT_ID,
      server_version: serverRow,
    });
    expect(upsert.upsert).not.toHaveBeenCalled();
    expect(outer.$transaction).not.toHaveBeenCalled();
  });

  it('FR-021: a replay of a conflicted intent by another principal is the canonical reused-with-different-request refusal', async () => {
    const { outer } = transactionalFixture(
      captureGrantStore(ANY_TEACHER_CAPTURE),
    );
    (outer.sync_conflicts.findFirst as jest.Mock).mockResolvedValue({
      id: STORED_CONFLICT_ID,
      tenant_id: 'tenant-1',
      principal_id: 'someone-else',
      operation_id: 'attendance_records.upsert',
      record_id: RECORD_ID,
      authored_version: { base_version: null, payload: PAYLOAD },
    });
    const service = new SyncOperationService(
      helper as unknown as SyncHelperService,
      upsert as unknown as SyncUpsertService,
      authz as unknown as SyncDeleteAuthzService,
      outer,
    );

    await expect(
      service.submit(operation(), 'user-1', 'tenant-1', ['admin']),
    ).rejects.toMatchObject({
      response: { code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST' },
    });
  });

  it('FR-021: a withdrawn-grade conflict keeps the withdrawn row as the server version, not null', async () => {
    const { gradeWithdrawnConflict } = await import('./sync-grade-withdrawal');
    const err = gradeWithdrawnConflict({
      id: RECORD_ID,
      tenant_id: 'tenant-1',
      updated_at: new Date('2026-11-10T10:00:00.000Z'),
      withdrawn_at: new Date('2026-11-10T09:00:00.000Z'),
    } as { id: string; updated_at: Date; tenant_id?: string });

    expect(err.details).toMatchObject({
      withdrawn: true,
      server_record: { id: RECORD_ID, withdrawn_at: expect.any(Date) },
    });
    expect(err.details?.server_record).not.toHaveProperty('tenant_id');
  });
});
