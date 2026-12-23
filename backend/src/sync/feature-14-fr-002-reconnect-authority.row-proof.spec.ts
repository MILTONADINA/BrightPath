/**
 * Feature 14 FR-002 (BP-BLUEPRINT-0030-001, BP-BLUEPRINT-0030-AC-001):
 * "cached authorization or settlement state changed offline MUST be ignored as
 * authority on reconnect, NestJS state MUST be revalidated, and the legitimate
 * intent MUST be preserved."
 *
 * The reconnect send is driven through the global validation pipe (the request
 * boundary) and SyncOperationService, with the server's own role rows as the
 * only authority. Client-side retention of a refused intent is the Flutter
 * store's half (f15_rejected_sync_visible_test.dart) and is not run here.
 */
import { NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { BrightPathValidationPipe } from '../common/validation/brightpath-validation.pipe';
import { PrismaService } from '../prisma/prisma.service';
import {
  ANY_TEACHER_CAPTURE,
  captureGrantStore,
} from '../attendance/attendance-capture-grant.spec-helper';
import { withOperationDefaults } from '../../test/support/sync-operation-prisma-mock';
import { SyncOperationRecordDto } from './dto/sync-operation-record.dto';
import { SyncDeleteAuthzService } from './sync-delete-authz.service';
import { SyncHelperService } from './sync-helper.service';
import { SYNC_OFFLINE_RELEASE_PROFILE } from './sync-offline-profile';
import { semanticDigest } from './sync-operation-digest.helper';
import { SyncOperationStatusService } from './sync-operation-status.service';
import { SyncOperationService } from './sync-operation.service';
import { SyncUpsertService } from './sync-upsert.service';

const ROW = 'feature 14 BP-BLUEPRINT-0030-001 FR-002';
const TENANT = 'tenant-1';
const USER = 'user-1';
const SCHOOL = '55555555-5555-4555-8555-555555555555';
const OTHER_SCHOOL = '66666666-6666-4666-8666-666666666666';
const RECORD_ID = '11111111-1111-4111-8111-111111111111';
const INTENT_ID = '33333333-3333-4333-8333-333333333333';
const RESENT_INTENT_ID = '44444444-4444-4444-8444-444444444444';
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

/** What the client sends on reconnect; `cachedRoles` is its own stale claim. */
function body(cachedRoles: string[], extra: Row = {}): Row {
  return {
    operation_id: OPERATION,
    intent_id: INTENT_ID,
    idempotency_key: 'intent-attendance-0001',
    semantic_digest: semanticDigest(OPERATION, RECORD_ID, PAYLOAD),
    sequence: 1,
    dependencies: [],
    record_id: RECORD_ID,
    payload: { ...PAYLOAD },
    captured_authority: {
      school_id: SCHOOL,
      roles: cachedRoles,
      profile_version: SYNC_OFFLINE_RELEASE_PROFILE.profile_version,
    },
    ...extra,
  };
}

const pipe = new BrightPathValidationPipe();

/** The same boundary `POST /sync/intents` runs before the service. */
async function received(value: Row): Promise<SyncOperationRecordDto> {
  const dto: unknown = await pipe.transform(value, {
    type: 'body',
    metatype: SyncOperationRecordDto,
  });
  if (!(dto instanceof SyncOperationRecordDto)) {
    throw new Error('The pipe did not build the operation record DTO');
  }
  return dto;
}

async function domainError(promise: Promise<unknown>) {
  const err: unknown = await promise.then(
    () => null,
    (e: unknown) => e,
  );
  if (!(err instanceof DomainException)) {
    throw new Error('Expected a typed refusal');
  }
  return err;
}

/** A stateful intent store over the server's CURRENT role rows. */
async function harness(roleRows: RoleRow[]) {
  const intents: Row[] = [];
  const matches = (row: Row, where: Row) =>
    row.tenant_id === where.tenant_id &&
    row.intent_id === where.intent_id &&
    (where.principal_id === undefined ||
      row.principal_id === where.principal_id);
  const grants = captureGrantStore(ANY_TEACHER_CAPTURE);
  const prisma = withOperationDefaults(
    {
      ...grants,
      organizations: {
        findMany: grants.organizations.findMany,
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
    },
    roleRows,
  );
  const upsert = jest.fn().mockResolvedValue({ success: true });
  const moduleRef = await Test.createTestingModule({
    providers: [
      SyncOperationService,
      SyncOperationStatusService,
      { provide: PrismaService, useValue: prisma },
      { provide: SyncHelperService, useValue: {} },
      { provide: SyncUpsertService, useValue: { upsert } },
      { provide: SyncDeleteAuthzService, useValue: {} },
    ],
  }).compile();
  return {
    service: moduleRef.get(SyncOperationService),
    statuses: moduleRef.get(SyncOperationStatusService),
    prisma,
    upsert,
    intents,
  };
}

const TEACHER_OF_SCHOOL: RoleRow[] = [
  { role: 'teacher', organization_id: SCHOOL },
];

/**
 * The session also holds a role in a sibling school, so the session's roles
 * differ from the captured tuple's while the tuple still matches SCHOOL.
 */
const TEACHER_HERE_PARENT_ELSEWHERE: RoleRow[] = [
  { role: 'teacher', organization_id: SCHOOL },
  { role: 'parent', organization_id: OTHER_SCHOOL },
];

describe(`${ROW}: offline-changed state is not authority on reconnect`, () => {
  it(`${ROW}: authorization raised in the offline cache has no effect and the intent is kept`, async () => {
    const h = await harness(TEACHER_OF_SCHOOL);

    const err = await domainError(
      h.service.submit(await received(body(['admin'])), USER, TENANT, [
        'teacher',
      ]),
    );

    expect(err.code).toBe(ErrorCode.SYNC_AUTHORITY_CHANGED);
    expect(err.getStatus()).toBe(409);
    expect(h.upsert).not.toHaveBeenCalled();
    // NestJS read its own rows for this tenant, principal and school.
    expect(h.prisma.user_roles.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          tenant_id: TENANT,
          user_id: USER,
          OR: [{ organization_id: SCHOOL }, { organization_id: null }],
        },
      }),
    );
    expect(h.intents).toEqual([
      expect.objectContaining({
        intent_id: INTENT_ID,
        record_id: RECORD_ID,
        operation_id: OPERATION,
        idempotency_key: 'intent-attendance-0001',
        semantic_digest: semanticDigest(OPERATION, RECORD_ID, PAYLOAD),
        principal_id: USER,
      }),
    ]);
    await expect(
      h.statuses.status(INTENT_ID, TENANT, USER),
    ).resolves.toMatchObject({
      status: 'CHANGED_AUTHORITY',
      operation_id: OPERATION,
      record_id: RECORD_ID,
    });
    await expect(
      h.statuses.status(INTENT_ID, TENANT, 'user-2'),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  // The refusal is terminal for its intent id (57 FR-013). "Preserved" on the
  // server therefore means it binds nothing but that id: the same work, with
  // the same record and key, is still accepted under current authority.
  it(`${ROW}: after the refusal the same work sent again under current authority commits exactly once`, async () => {
    const h = await harness(TEACHER_OF_SCHOOL);
    await domainError(
      h.service.submit(await received(body(['admin'])), USER, TENANT, [
        'teacher',
      ]),
    );

    const resend = async () =>
      h.service.submit(
        await received(body(['teacher'], { intent_id: RESENT_INTENT_ID })),
        USER,
        TENANT,
        ['teacher'],
      );
    await resend();
    await expect(resend()).resolves.toEqual({ success: true });

    expect(h.upsert).toHaveBeenCalledTimes(1);
    expect(h.upsert).toHaveBeenCalledWith(
      'attendance_records',
      expect.objectContaining(PAYLOAD),
      USER,
      TENANT,
      ['teacher'],
      expect.anything(),
      expect.any(Function),
    );
    expect(h.intents).toEqual([
      expect.objectContaining({
        intent_id: INTENT_ID,
        status: 'CHANGED_AUTHORITY',
      }),
      expect.objectContaining({
        intent_id: RESENT_INTENT_ID,
        status: 'COMMITTED',
      }),
    ]);
  });

  it(`${ROW}: a cached owner claim for a school the server gives no role in grants nothing`, async () => {
    const h = await harness([
      { role: 'teacher', organization_id: OTHER_SCHOOL },
    ]);

    const err = await domainError(
      h.service.submit(await received(body(['owner'])), USER, TENANT, [
        'owner',
      ]),
    );

    expect(err.code).toBe(ErrorCode.SYNC_AUTHORITY_CHANGED);
    expect(h.upsert).not.toHaveBeenCalled();
  });

  it.each([
    ['a settlement operation', { operation_id: 'payments.settle' }],
    [
      'a settlement state inside the record',
      { payload: { ...PAYLOAD, settlement_state: 'settled' } },
    ],
    ['a settlement state on the envelope', { settlement_state: 'settled' }],
  ])(
    `${ROW}: %s from the offline cache is refused at the boundary and the legitimate intent still commits once`,
    async (_label, cached) => {
      const h = await harness(TEACHER_HERE_PARENT_ELSEWHERE);

      const err = await domainError(received(body(['teacher'], cached)));

      expect(err.getStatus()).toBe(400);
      expect(h.prisma.$transaction).not.toHaveBeenCalled();
      expect(h.intents).toEqual([]);

      const send = async () =>
        h.service.submit(await received(body(['teacher'])), USER, TENANT, [
          'teacher',
          'parent',
        ]);
      await send();
      await expect(send()).resolves.toEqual({ success: true });

      expect(h.upsert).toHaveBeenCalledTimes(1);
      // The write runs under the verified session's roles, never the cache's.
      expect(h.upsert).toHaveBeenCalledWith(
        'attendance_records',
        expect.objectContaining({ id: RECORD_ID }),
        USER,
        TENANT,
        ['teacher', 'parent'],
        expect.anything(),
        expect.any(Function),
      );
      expect(h.intents).toEqual([
        expect.objectContaining({
          intent_id: INTENT_ID,
          principal_id: USER,
          status: 'COMMITTED',
        }),
      ]);
    },
  );
});
