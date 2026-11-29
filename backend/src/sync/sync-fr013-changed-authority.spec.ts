/**
 * FR-013 / US-57.3 (BP-OFFLINE-SEND-001; BP-BLUEPRINT-0313-R01/R02-AC-001):
 * an intent captured before a role, profile or roster change receives a typed
 * changed-authority outcome before any effect, the refusal is recorded on the
 * intent so authenticated status distinguishes it after reconnect, and a
 * replay never creates an effect or a second intent.
 */
import { ConflictException } from '@nestjs/common';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { SyncHelperService } from './sync-helper.service';
import { SyncUpsertService } from './sync-upsert.service';
import { SyncDeleteAuthzService } from './sync-delete-authz.service';
import { SyncOperationService } from './sync-operation.service';
import { SyncOperationBatchService } from './sync-operation-batch.service';
import { SyncOperationStatusService } from './sync-operation-status.service';
import { classifySyncBatchError } from './sync-operation-batch.classify';
import {
  SyncOperationAuthorityTupleDto,
  SyncOperationRecordDto,
} from './dto/sync-operation-record.dto';
import { semanticDigest } from './sync-operation-digest.helper';
import { CHANGED_AUTHORITY_INTENT_STATUS } from './sync-operation-authority.helper';
import { SYNC_OFFLINE_RELEASE_PROFILE } from './sync-offline-profile';
import { withOperationDefaults } from '../../test/support/sync-operation-prisma-mock';
import {
  ANY_TEACHER_CAPTURE,
  captureGrantStore,
} from '../attendance/attendance-capture-grant.spec-helper';

const TENANT = 'tenant-1';
const USER = 'user-1';
const SCHOOL = '55555555-5555-4555-8555-555555555555';
const OTHER_SCHOOL = '66666666-6666-4666-8666-666666666666';
const RECORD_ID = '11111111-1111-4111-8111-111111111111';
const INTENT_ID = '33333333-3333-4333-8333-333333333333';
const CLASS_ID = '22222222-2222-4222-8222-222222222222';
const OPERATION = 'attendance_records.upsert';
const PAYLOAD = {
  id: RECORD_ID,
  class_id: CLASS_ID,
  date: '2026-08-15',
  status: 'submitted',
};

type Row = Record<string, unknown>;
type RoleRow = { role: string; organization_id: string | null };

function tuple(
  overrides: Partial<SyncOperationAuthorityTupleDto> = {},
): SyncOperationAuthorityTupleDto {
  return {
    school_id: SCHOOL,
    roles: ['admin'],
    profile_version: SYNC_OFFLINE_RELEASE_PROFILE.profile_version,
    ...overrides,
  };
}

function operation(
  captured?: SyncOperationAuthorityTupleDto | null,
): SyncOperationRecordDto {
  return {
    operation_id: OPERATION,
    intent_id: INTENT_ID,
    idempotency_key: 'intent-attendance-0001',
    semantic_digest: semanticDigest(OPERATION, RECORD_ID, PAYLOAD),
    sequence: 1,
    dependencies: [],
    record_id: RECORD_ID,
    payload: PAYLOAD,
    captured_authority: captured,
  } as SyncOperationRecordDto;
}

/** A stateful intent store: a recorded refusal is visible to every replay. */
function harness(
  roleRows: RoleRow[] = [{ role: 'admin', organization_id: null }],
) {
  const intents: Row[] = [];
  const audits: Row[] = [];
  const matches = (row: Row, where: Row) =>
    row.tenant_id === where.tenant_id && row.intent_id === where.intent_id;
  const prisma = withOperationDefaults(
    {
      ...captureGrantStore(ANY_TEACHER_CAPTURE),
      ...{
        organizations: {
          findMany:
            captureGrantStore(ANY_TEACHER_CAPTURE).organizations.findMany,
          findFirst: jest.fn(({ where }: { where: Row }) =>
            Promise.resolve(
              where.id === SCHOOL && where.tenant_id === TENANT
                ? { id: SCHOOL }
                : null,
            ),
          ),
        },
        classes: {
          findFirst: jest.fn().mockResolvedValue({ organization_id: SCHOOL }),
        },
        sync_operation_intents: {
          findFirst: jest.fn(({ where }: { where: Row }) =>
            Promise.resolve(intents.find((r) => matches(r, where)) ?? null),
          ),
          createMany: jest.fn(({ data }: { data: Row[] }) => {
            let count = 0;
            for (const row of data) {
              if (intents.some((r) => matches(r, row))) continue;
              intents.push({ ...row });
              count += 1;
            }
            return Promise.resolve({ count });
          }),
          updateMany: jest.fn(({ where }: { where: Row }) => {
            const row = intents.find((r) => matches(r, where));
            if (row) row.status = 'COMMITTED';
            return Promise.resolve({ count: row ? 1 : 0 });
          }),
          count: jest.fn().mockResolvedValue(0),
        },
        audit_logs: {
          create: jest.fn(({ data }: { data: Row }) => {
            audits.push(data);
            return Promise.resolve(data);
          }),
        },
      },
    },
    roleRows,
  );
  const upsert = { upsert: jest.fn().mockResolvedValue({ success: true }) };
  const service = new SyncOperationService(
    { softDeleteSafe: jest.fn() } as unknown as SyncHelperService,
    upsert as unknown as SyncUpsertService,
    { assertCanDelete: jest.fn() } as unknown as SyncDeleteAuthzService,
    prisma,
  );
  return { prisma, service, upsert, intents, audits };
}

async function expectChangedAuthority(promise: Promise<unknown>) {
  const err: unknown = await promise.then(
    () => null,
    (e: unknown) => e,
  );
  expect(err).toBeInstanceOf(DomainException);
  expect((err as DomainException).code).toBe(ErrorCode.SYNC_AUTHORITY_CHANGED);
  expect((err as DomainException).getStatus()).toBe(409);
  return err as DomainException;
}

describe('FR-013 changed-authority outcome before any effect', () => {
  it('commits once when the captured tuple still matches current authority', async () => {
    const h = harness();
    await h.service.submit(operation(tuple()), USER, TENANT, ['admin']);
    expect(h.upsert.upsert).toHaveBeenCalledTimes(1);
    expect(h.intents).toHaveLength(1);
    expect(h.intents[0].status).toBe('COMMITTED');
  });

  it('a narrowed role set in the captured school is CHANGED_AUTHORITY with no effect', async () => {
    const h = harness([{ role: 'teacher', organization_id: SCHOOL }]);
    const err = await expectChangedAuthority(
      h.service.submit(
        operation(tuple({ roles: ['admin', 'teacher'] })),
        USER,
        TENANT,
        ['teacher'],
      ),
    );
    expect(err.details).toEqual({ reason: 'ROLES' });
    expect(h.upsert.upsert).not.toHaveBeenCalled();
    expect(h.intents).toEqual([
      expect.objectContaining({
        intent_id: INTENT_ID,
        principal_id: USER,
        organization_id: null,
        status: CHANGED_AUTHORITY_INTENT_STATUS,
      }),
    ]);
    expect(h.audits).toEqual([
      expect.objectContaining({
        action: 'sync.operation.changed_authority',
        status: 'denied',
      }),
    ]);
  });

  it('a widened role set is also a change, never a silent commit', async () => {
    const h = harness([
      { role: 'teacher', organization_id: SCHOOL },
      { role: 'admin', organization_id: SCHOOL },
    ]);
    await expectChangedAuthority(
      h.service.submit(operation(tuple({ roles: ['teacher'] })), USER, TENANT),
    );
    expect(h.upsert.upsert).not.toHaveBeenCalled();
  });

  it('a moved school (role rows only elsewhere) is CHANGED_AUTHORITY, not an opaque 403', async () => {
    const h = harness([{ role: 'teacher', organization_id: OTHER_SCHOOL }]);
    const err = await expectChangedAuthority(
      h.service.submit(operation(tuple({ roles: ['teacher'] })), USER, TENANT),
    );
    expect(err.details).toEqual({ reason: 'SCHOOL' });
    expect(h.upsert.upsert).not.toHaveBeenCalled();
  });

  it('a captured school outside the tenant is CHANGED_AUTHORITY (tenant predicate on the school read)', async () => {
    const h = harness();
    await expectChangedAuthority(
      h.service.submit(
        operation(tuple({ school_id: OTHER_SCHOOL })),
        USER,
        TENANT,
      ),
    );
    expect(h.prisma.organizations.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: OTHER_SCHOOL, tenant_id: TENANT },
      }),
    );
  });

  it('a different release profile version is CHANGED_AUTHORITY', async () => {
    const h = harness();
    const err = await expectChangedAuthority(
      h.service.submit(
        operation(
          tuple({
            profile_version: SYNC_OFFLINE_RELEASE_PROFILE.profile_version + 1,
          }),
        ),
        USER,
        TENANT,
      ),
    );
    expect(err.details).toEqual({ reason: 'PROFILE' });
  });

  it('an unverifiable roster version is denied by default, never committed', async () => {
    const h = harness();
    const err = await expectChangedAuthority(
      h.service.submit(
        operation(tuple({ roster_version: 'roster-v7' })),
        USER,
        TENANT,
      ),
    );
    expect(err.details).toEqual({ reason: 'ROSTER_UNVERIFIABLE' });
    expect(h.upsert.upsert).not.toHaveBeenCalled();
  });

  it('reads current roles with tenant AND school predicates', async () => {
    const h = harness();
    await h.service.submit(operation(tuple()), USER, TENANT);
    expect(h.prisma.user_roles.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          tenant_id: TENANT,
          user_id: USER,
          OR: [{ organization_id: SCHOOL }, { organization_id: null }],
        },
      }),
    );
  });
});

describe('FR-013 replay of a changed-authority intent', () => {
  it('stays CHANGED_AUTHORITY on replay even without the tuple or after authority is restored', async () => {
    const h = harness([{ role: 'teacher', organization_id: SCHOOL }]);
    await expectChangedAuthority(
      h.service.submit(operation(tuple({ roles: ['admin'] })), USER, TENANT),
    );
    // Authority restored and the tuple dropped: the intent is still terminal.
    h.prisma.user_roles.findMany.mockResolvedValue([
      { role: 'admin', organization_id: null },
    ]);
    await expectChangedAuthority(
      h.service.submit(operation(undefined), USER, TENANT),
    );
    await expectChangedAuthority(
      h.service.submit(operation(tuple()), USER, TENANT),
    );
    expect(h.upsert.upsert).not.toHaveBeenCalled();
    expect(h.intents).toHaveLength(1);
    expect(h.audits).toHaveLength(1);
  });

  it('a replay with different content under the same intent id is the idempotency refusal', async () => {
    const h = harness([{ role: 'teacher', organization_id: SCHOOL }]);
    await expectChangedAuthority(
      h.service.submit(operation(tuple({ roles: ['admin'] })), USER, TENANT),
    );
    const altered = {
      ...operation(undefined),
      idempotency_key: 'intent-attendance-9999',
    } as SyncOperationRecordDto;
    await expect(
      h.service.submit(altered, USER, TENANT),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(h.intents).toHaveLength(1);
  });

  it('a concurrent pending claim of the same intent answers the concurrent-claim refusal', async () => {
    const h = harness([{ role: 'teacher', organization_id: SCHOOL }]);
    h.prisma.sync_operation_intents.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({
        intent_id: INTENT_ID,
        operation_id: OPERATION,
        record_id: RECORD_ID,
        semantic_digest: semanticDigest(OPERATION, RECORD_ID, PAYLOAD),
        idempotency_key: 'intent-attendance-0001',
        status: 'PENDING',
      });
    h.prisma.sync_operation_intents.createMany.mockResolvedValueOnce({
      count: 0,
    });
    const err: unknown = await h.service
      .submit(operation(tuple({ roles: ['admin'] })), USER, TENANT)
      .catch((e: unknown) => e);
    expect((err as DomainException).code).toBe(ErrorCode.SYNC_INTENT_CONFLICT);
    expect(h.upsert.upsert).not.toHaveBeenCalled();
  });
});

describe('US-57.3 typed outcomes after reconnect', () => {
  it('the batch answers a typed CHANGED_AUTHORITY item result', async () => {
    const h = harness([{ role: 'teacher', organization_id: SCHOOL }]);
    const batch = new SyncOperationBatchService(h.service);
    const results = await batch.submitBatch(
      [operation(tuple({ roles: ['admin'] }))],
      USER,
      TENANT,
    );
    expect(results).toEqual([
      {
        intent_id: INTENT_ID,
        status: 'CHANGED_AUTHORITY',
        code: ErrorCode.SYNC_AUTHORITY_CHANGED,
      },
    ]);
  });

  it('classifies the domain code as CHANGED_AUTHORITY, never INDETERMINATE or REJECTED', () => {
    expect(
      classifySyncBatchError(
        new DomainException(ErrorCode.SYNC_AUTHORITY_CHANGED, 'changed'),
      ),
    ).toEqual({
      status: 'CHANGED_AUTHORITY',
      code: ErrorCode.SYNC_AUTHORITY_CHANGED,
    });
  });

  it.each([
    ['COMMITTED', 'COMMITTED'],
    ['PENDING', 'PENDING'],
    [CHANGED_AUTHORITY_INTENT_STATUS, 'CHANGED_AUTHORITY'],
  ])(
    'authenticated status maps stored %s to %s (distinguishable after reconnect)',
    async (stored, answered) => {
      const prisma = withOperationDefaults(
        {
          ...captureGrantStore(ANY_TEACHER_CAPTURE),
          ...{
            sync_operation_intents: {
              findFirst: jest.fn().mockResolvedValue({
                status: stored,
                operation_id: OPERATION,
                record_id: RECORD_ID,
              }),
            },
          },
        },
        [{ role: 'teacher', organization_id: OTHER_SCHOOL }],
      );
      const statuses = new SyncOperationStatusService(prisma);
      const result = await statuses.status(INTENT_ID, TENANT, USER);
      expect(result.status).toBe(answered);
      expect(prisma.sync_operation_intents.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            tenant_id: TENANT,
            intent_id: INTENT_ID,
            principal_id: USER,
          }),
        }),
      );
    },
  );
});
