/**
 * Feature 57 FR-013 (BP-OFFLINE-SEND-001): the school captured with an intent
 * must be the leaf school of the target record.
 *
 * The actor holds the same role in BOTH sibling schools, so the captured-tuple
 * comparison and the operation's school scope both admit the send. Only the
 * binding in sync-operation-commit.helper.ts can refuse it.
 */
import { Test } from '@nestjs/testing';
import { captureGrantStore } from '../attendance/attendance-capture-grant.spec-helper';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import { withOperationDefaults } from '../../test/support/sync-operation-prisma-mock';
import { SyncOperationRecordDto } from './dto/sync-operation-record.dto';
import { SyncDeleteAuthzService } from './sync-delete-authz.service';
import { SyncHelperService } from './sync-helper.service';
import { SYNC_OFFLINE_RELEASE_PROFILE } from './sync-offline-profile';
import { semanticDigest } from './sync-operation-digest.helper';
import { SyncOperationService } from './sync-operation.service';
import { SyncUpsertService } from './sync-upsert.service';

const ROW = 'feature 57 BP-OFFLINE-SEND-001 FR-013';
const TENANT = 'tenant-1';
const USER = 'user-1';
const SCHOOL = '55555555-5555-4555-8555-555555555555';
const SIBLING_SCHOOL = '66666666-6666-4666-8666-666666666666';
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

function record(capturedSchool: string): SyncOperationRecordDto {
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
      school_id: capturedSchool,
      roles: ['teacher'],
      profile_version: SYNC_OFFLINE_RELEASE_PROFILE.profile_version,
    },
  };
}

/** The class on the record belongs to the SIBLING school. */
async function harness() {
  const intents: Row[] = [];
  const grants = captureGrantStore([
    { organizationId: SCHOOL },
    { organizationId: SIBLING_SCHOOL },
  ]);
  const prisma = withOperationDefaults(
    {
      ...grants,
      organizations: {
        findMany: grants.organizations.findMany,
        findFirst: jest.fn(({ where }: { where: Row }) =>
          Promise.resolve(
            where.tenant_id === TENANT ? { id: String(where.id) } : null,
          ),
        ),
      },
      classes: {
        findFirst: jest
          .fn()
          .mockResolvedValue({ organization_id: SIBLING_SCHOOL }),
      },
      sync_operation_intents: {
        findFirst: jest.fn().mockResolvedValue(null),
        createMany: jest.fn(({ data }: { data: Row[] }) => {
          intents.push(...data.map((d) => ({ ...d })));
          return Promise.resolve({ count: data.length });
        }),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        count: jest.fn().mockResolvedValue(0),
      },
    },
    [
      { role: 'teacher', organization_id: SCHOOL },
      { role: 'teacher', organization_id: SIBLING_SCHOOL },
    ],
  );
  const upsert = jest.fn().mockResolvedValue({ success: true });
  const moduleRef = await Test.createTestingModule({
    providers: [
      SyncOperationService,
      { provide: PrismaService, useValue: prisma },
      { provide: SyncHelperService, useValue: {} },
      { provide: SyncUpsertService, useValue: { upsert } },
      { provide: SyncDeleteAuthzService, useValue: {} },
    ],
  }).compile();
  return {
    service: moduleRef.get(SyncOperationService),
    upsert,
    intents,
  };
}

describe(`${ROW}: the captured school binds the target record school`, () => {
  it(`${ROW}: a school captured for a sibling of the target school is CHANGED_AUTHORITY with no claim and no effect`, async () => {
    const h = await harness();

    const err: unknown = await h.service
      .submit(record(SCHOOL), USER, TENANT, ['teacher'])
      .then(
        () => null,
        (e: unknown) => e,
      );

    if (!(err instanceof DomainException)) {
      throw new Error('Expected a typed refusal');
    }
    expect(err.code).toBe(ErrorCode.SYNC_AUTHORITY_CHANGED);
    expect(err.details).toEqual({ reason: 'SCHOOL' });
    expect(h.upsert).not.toHaveBeenCalled();
    // The pre-scope comparison would have recorded a CHANGED_AUTHORITY row; an
    // empty store shows the refusal came from the target binding.
    expect(h.intents).toEqual([]);
  });

  it(`${ROW}: the same send captured for the target school commits`, async () => {
    const h = await harness();

    await h.service.submit(record(SIBLING_SCHOOL), USER, TENANT, ['teacher']);

    expect(h.upsert).toHaveBeenCalledTimes(1);
    expect(h.intents).toEqual([
      expect.objectContaining({ organization_id: SIBLING_SCHOOL }),
    ]);
  });
});
