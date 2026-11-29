/**
 * FR-006 (BP-OFFLINE-JOURNEY-ADMISSION-001), features/feature-57: each
 * additional offline operation MUST have its own reviewed custody, conflict and
 * recovery contract (a journey descriptor); adding a route or native command
 * without it MUST NOT enable offline behaviour, and a PWA MAY remain
 * unsupported for a native-only admitted operation.
 *
 * Asserted against the real catalogue, journey registry, conflict-contract
 * registry, release profile and SyncOperationService.submit path. Written, not
 * run (owner order 2026-11-10).
 */
import { OfflineJourneyDescriptor } from '../offline/offline-journey-descriptor';
import { ErrorCode } from '../common/errors/error-codes';
import { SyncController } from './sync.controller';
import { SyncDeleteAuthzService } from './sync-delete-authz.service';
import { SyncHelperService } from './sync-helper.service';
import { SyncOperationService } from './sync-operation.service';
import { SyncUpsertService } from './sync-upsert.service';
import { SyncOperationRecordDto } from './dto/sync-operation-record.dto';
import { semanticDigest } from './sync-operation-digest.helper';
import {
  SYNC_OPERATION_CATALOGUE,
  SYNC_OPERATION_IDS,
  SyncOperationId,
} from './sync-operation-catalogue';
import {
  SYNC_OPERATION_JOURNEYS,
  assertSyncOperationJourneyAdmitted,
} from './sync-operation-journey';
import { conflictContractFor } from './sync-operation-conflict-contract';
import {
  SYNC_OFFLINE_RELEASE_PROFILE,
  SyncOfflineProfile,
} from './sync-offline-profile';
import { validateOperation } from './sync-operation-validate.helper';
import { withOperationDefaults } from '../../test/support/sync-operation-prisma-mock';
import {
  ANY_TEACHER_CAPTURE,
  captureGrantStore,
} from '../attendance/attendance-capture-grant.spec-helper';

const RECORD_ID = '11111111-1111-4111-8111-111111111111';
const INTENT_ID = '33333333-3333-4333-8333-333333333333';
const CLASS_ID = '22222222-2222-4222-8222-222222222222';
const PAYLOAD = {
  id: RECORD_ID,
  class_id: CLASS_ID,
  date: '2026-11-12',
  status: 'submitted',
};

type Journeys = Partial<Record<SyncOperationId, OfflineJourneyDescriptor>>;

function operation(operationId: string): SyncOperationRecordDto {
  return {
    operation_id: operationId,
    intent_id: INTENT_ID,
    idempotency_key: 'intent-fr006-0001',
    semantic_digest: semanticDigest(operationId, RECORD_ID, PAYLOAD),
    sequence: 1,
    dependencies: [],
    record_id: RECORD_ID,
    payload: PAYLOAD,
  } as SyncOperationRecordDto;
}

function journeysWithout(operationId: SyncOperationId): Journeys {
  const journeys: Journeys = { ...SYNC_OPERATION_JOURNEYS };
  delete journeys[operationId];
  return journeys;
}

describe('FR-006 every offline operation carries its own journey descriptor', () => {
  it('FR-006: the journey registry covers exactly the catalogue, one descriptor per operation', () => {
    expect(Object.keys(SYNC_OPERATION_JOURNEYS).sort()).toEqual(
      [...SYNC_OPERATION_IDS].sort(),
    );
    expect(Object.keys(SYNC_OPERATION_CATALOGUE).sort()).toEqual(
      [...SYNC_OPERATION_IDS].sort(),
    );
    const journeyIds = SYNC_OPERATION_IDS.map(
      (id) => SYNC_OPERATION_JOURNEYS[id].journey_id,
    );
    expect(new Set(journeyIds).size).toBe(SYNC_OPERATION_IDS.length);
  });

  it('FR-006: each descriptor names its operation and a complete custody, revocation and reset contract', () => {
    expect(Array.from(SYNC_OPERATION_IDS).length).toBeGreaterThan(0);
    for (const id of SYNC_OPERATION_IDS) {
      const d = SYNC_OPERATION_JOURNEYS[id];
      expect(d.journey_id).toBe(id);
      expect(d.descriptor_version).toBeGreaterThanOrEqual(1);
      expect(Number.isInteger(d.schema_version)).toBe(true);
      expect(Number.isInteger(d.queue_bound)).toBe(true);
      expect(d.queue_bound).toBeGreaterThan(0);
      expect(d.revocation_policy?.trim()).toBeTruthy();
      expect(d.reset_behaviour?.trim()).toBeTruthy();
      expect(() => assertSyncOperationJourneyAdmitted(id)).not.toThrow();
    }
  });

  it('FR-006: each operation also declares its own conflict contract (no generic win rule)', () => {
    expect(Array.from(SYNC_OPERATION_IDS).length).toBeGreaterThan(0);
    for (const id of SYNC_OPERATION_IDS) {
      expect(() => conflictContractFor(id)).not.toThrow();
    }
  });

  it('FR-006: an operation id outside the catalogue has no descriptor and is refused', () => {
    for (const id of ['homework.upsert', 'messages.upsert', 'fees.upsert']) {
      expect(() => assertSyncOperationJourneyAdmitted(id)).toThrow(
        expect.objectContaining({
          response: expect.objectContaining({
            code: 'OFFLINE.JOURNEY_NOT_ADMITTED',
            journey_id: id,
          }),
        }),
      );
    }
  });

  it.each([
    ['schema_version', { schema_version: 0 }],
    ['queue_bound', { queue_bound: 0 }],
    ['revocation_policy', { revocation_policy: '  ' }],
    ['reset_behaviour', { reset_behaviour: null }],
  ] as const)(
    'FR-006: a descriptor with an invalid %s is not admitted',
    (field, patch) => {
      const journeys: Journeys = {
        ...SYNC_OPERATION_JOURNEYS,
        'grades.upsert': {
          ...SYNC_OPERATION_JOURNEYS['grades.upsert'],
          ...patch,
        },
      };
      expect(() =>
        assertSyncOperationJourneyAdmitted('grades.upsert', journeys),
      ).toThrow(
        expect.objectContaining({
          response: expect.objectContaining({ missing: [field] }),
        }),
      );
    },
  );
});

describe('FR-006 a new route or command without a descriptor enables nothing', () => {
  const upsert = { upsert: jest.fn() };
  const helper = { softDeleteSafe: jest.fn() };
  const authz = { assertCanDelete: jest.fn() };

  function build() {
    const prisma = withOperationDefaults(
      captureGrantStore(ANY_TEACHER_CAPTURE),
    );
    const service = new SyncOperationService(
      helper as unknown as SyncHelperService,
      upsert as unknown as SyncUpsertService,
      authz as unknown as SyncDeleteAuthzService,
      prisma,
    );
    return { prisma, service };
  }

  beforeEach(() => jest.clearAllMocks());

  it('FR-006: a listed catalogue operation whose descriptor is withdrawn is refused before any read or write', async () => {
    const { prisma, service } = build();

    await expect(
      service.submit(
        operation('security_rounds.upsert'),
        'user-1',
        'tenant-1',
        ['security'],
        SYNC_OFFLINE_RELEASE_PROFILE,
        journeysWithout('security_rounds.upsert'),
      ),
    ).rejects.toMatchObject({
      response: { code: 'OFFLINE.JOURNEY_NOT_ADMITTED' },
    });

    expect(prisma.sync_operation_intents.findFirst).not.toHaveBeenCalled();
    expect(prisma.user_roles.findMany).not.toHaveBeenCalled();
    expect(prisma.$transaction).not.toHaveBeenCalled();
    expect(upsert.upsert).not.toHaveBeenCalled();
    expect(helper.softDeleteSafe).not.toHaveBeenCalled();
  });

  it('FR-006: withdrawing one descriptor leaves the other operations admitted (per-operation, not global)', async () => {
    const { service } = build();
    upsert.upsert.mockResolvedValue({ success: true, id: RECORD_ID });

    await service.submit(
      operation('attendance_records.upsert'),
      'user-1',
      'tenant-1',
      ['admin'],
      SYNC_OFFLINE_RELEASE_PROFILE,
      journeysWithout('security_rounds.upsert'),
    );

    expect(upsert.upsert).toHaveBeenCalledTimes(1);
  });

  it('FR-006: a profile that lists an uncatalogued command still cannot enable it', () => {
    const widened = {
      ...SYNC_OFFLINE_RELEASE_PROFILE,
      operations: [...SYNC_OPERATION_IDS, 'homework.upsert'],
    } as unknown as SyncOfflineProfile;

    expect(() =>
      validateOperation(
        operation('homework.upsert'),
        widened,
        SYNC_OPERATION_JOURNEYS,
      ),
    ).toThrow(
      expect.objectContaining({ code: ErrorCode.SYNC_ENVELOPE_REFUSED }),
    );
  });

  it('FR-006: a descriptor supplied for an uncatalogued command is ignored; the registry is reviewed code, not input', () => {
    const forged = {
      ...SYNC_OPERATION_JOURNEYS,
      'homework.upsert': {
        ...SYNC_OPERATION_JOURNEYS['grades.upsert'],
        journey_id: 'homework.upsert',
      },
    } as unknown as Journeys;

    expect(() =>
      assertSyncOperationJourneyAdmitted('homework.upsert', forged),
    ).toThrow(
      expect.objectContaining({
        response: expect.objectContaining({
          code: 'OFFLINE.JOURNEY_NOT_ADMITTED',
        }),
      }),
    );
  });

  it('FR-006: the generic table route stays refused, so a new table cannot enter through it', () => {
    // FR-008/FR-019 with O-53-4/DC-5: the retired generic envelope answers the single
    // registered disabled-operation response before any body is read.
    expect(() => new SyncController().refuseTableEnvelope()).toThrow(
      expect.objectContaining({ code: ErrorCode.RELEASE_OPERATION_DISABLED }),
    );
  });

  it('FR-006: the admitted operations belong to the native profile; the PWA is not implied', () => {
    expect(SYNC_OFFLINE_RELEASE_PROFILE.profile_id).toBe(
      'native-offline-operations',
    );
  });
});
