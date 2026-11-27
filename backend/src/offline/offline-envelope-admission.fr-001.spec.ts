import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { OfflineEnvelope } from '../common/graph-typed-offline-policy-helper';
import {
  COMPILED_OFFLINE_ENVELOPES,
  OFFLINE_PACK_JOURNEY,
  OFFLINE_PRELOAD_JOURNEY,
  OfflineEnvelopeAdmissionHelper,
  admitOfflineEnvelope,
} from './offline-envelope-admission.helper';
import { OfflinePreloadController } from './offline-preload.controller';
import { SyncOfflineController } from '../sync/sync-offline.controller';
import { assertSyncOfflinePackAdmitted } from '../sync/sync-offline-admission.helper';

// Feature 27 FR-010 gates POST /sync/offline-pack on the compiled profile
// (disabled in FIRST_SCHOOL_PORTAL_V1) before the feature 39 envelope check.
// The real profile gate stays in force for every case except the one that
// proves an admitted envelope is served, which opens that gate explicitly.
jest.mock('../sync/sync-offline-admission.helper', () => {
  const actual = jest.requireActual('../sync/sync-offline-admission.helper');
  return {
    ...actual,
    assertSyncOfflinePackAdmitted: jest.fn(
      actual.assertSyncOfflinePackAdmitted,
    ),
  };
});

/**
 * Feature 39 FR-001 / US-39.1 (BP-BLUEPRINT-0017-AC-001): an incomplete
 * offline envelope is rejected at admission; a complete one is admitted; an
 * unadmitted journey is denied before any domain read.
 */
const PRINCIPAL = '11111111-1111-4111-8111-111111111111';
const TENANT = '22222222-2222-4222-8222-222222222222';

function completeEnvelope(journey = OFFLINE_PRELOAD_JOURNEY): OfflineEnvelope {
  return {
    journey_id: journey,
    preload_authority: { catalogue_operation_id: journey },
    partition: {
      principal_id: PRINCIPAL,
      tenant_id: TENANT,
      school_id: '33333333-3333-4333-8333-333333333333',
      schema_profile_version: 'test-profile-1',
    },
    versions: { dataset_version: 'ds-1', operation_versions: ['op-1'] },
    limits: { max_items: 100, max_bytes: 1_000_000 },
    stale_state: { max_age_seconds: 3600, on_stale: 'LOCK' },
    custody: { storage: 'ENCRYPTED_DRIFT', key_custody: 'test-isolated-key' },
    logout_recovery: { on_logout: 'PURGE', on_revocation: 'LOCK' },
    device_loss_rpo_statement:
      'Marks not yet uploaded are lost if this device is lost.',
    offline_operations: [journey],
  };
}

describe('BPA-TYPED-OFFLINE FR-001 offline envelope admission', () => {
  it('compiles no envelope in FIRST_SCHOOL_PORTAL_V1 (LB-18)', () => {
    expect(COMPILED_OFFLINE_ENVELOPES).toHaveLength(0);
  });

  it('rejects an envelope missing its logout recovery and never registers it', () => {
    const env = completeEnvelope();
    delete env.logout_recovery;
    const { registry, result } = admitOfflineEnvelope(new Map(), env);
    expect(result).toEqual(
      expect.objectContaining({
        admitted: false,
        missing: ['logout_recovery'],
      }),
    );
    expect(registry.size).toBe(0);

    const helper = new OfflineEnvelopeAdmissionHelper();
    expect(helper.admit(env).admitted).toBe(false);
    expect(helper.rejected()).toHaveLength(1);
    expect(() =>
      helper.requireAdmitted(OFFLINE_PRELOAD_JOURNEY, PRINCIPAL, TENANT),
    ).toThrow(DomainException);
  });

  it('admits a complete envelope and returns its authority, partition, versions, limits and stale state', () => {
    const helper = new OfflineEnvelopeAdmissionHelper();
    expect(helper.admit(completeEnvelope()).admitted).toBe(true);
    const summary = helper.requireAdmitted(
      OFFLINE_PRELOAD_JOURNEY,
      PRINCIPAL,
      TENANT,
    );
    expect(summary.preload_authority.catalogue_operation_id).toBe(
      OFFLINE_PRELOAD_JOURNEY,
    );
    expect(summary.partition.tenant_id).toBe(TENANT);
    expect(summary.versions.dataset_version).toBe('ds-1');
    expect(summary.limits).toEqual({ max_items: 100, max_bytes: 1_000_000 });
    expect(summary.stale_state).toEqual({
      max_age_seconds: 3600,
      on_stale: 'LOCK',
    });
    expect(summary.local_result_label).toBe('LOCAL_PENDING');
    expect(summary).not.toHaveProperty('custody');
  });

  it('does not let one tenant admission serve another tenant or principal', () => {
    const helper = new OfflineEnvelopeAdmissionHelper();
    helper.admit(completeEnvelope());
    expect(() =>
      helper.requireAdmitted(
        OFFLINE_PRELOAD_JOURNEY,
        PRINCIPAL,
        'other-tenant',
      ),
    ).toThrow(DomainException);
    expect(() =>
      helper.requireAdmitted(OFFLINE_PRELOAD_JOURNEY, 'other', TENANT),
    ).toThrow(DomainException);
    expect(() =>
      helper.requireAdmitted(OFFLINE_PRELOAD_JOURNEY, PRINCIPAL, undefined),
    ).toThrow(DomainException);
  });

  it('denies an unadmitted preload with RELEASE.OPERATION.DISABLED before any domain read', async () => {
    const service = { preload: jest.fn() };
    const controller = new OfflinePreloadController(
      service as never,
      new OfflineEnvelopeAdmissionHelper(),
    );
    const req = { user: { sub: PRINCIPAL, tenant_id: TENANT } } as never;
    await expect(controller.preload(req)).rejects.toMatchObject({
      code: ErrorCode.RELEASE_OPERATION_DISABLED,
    });
    expect(service.preload).not.toHaveBeenCalled();
  });

  it('denies an unadmitted offline-pack before any table read', async () => {
    const helper = {
      queryTableSafe: jest.fn(),
      queryTombstonesSafe: jest.fn(),
    };
    const controller = new SyncOfflineController(
      helper as never,
      new OfflineEnvelopeAdmissionHelper(),
    );
    const req = {
      user: { sub: PRINCIPAL, tenant_id: TENANT },
      userRoles: ['admin'],
    } as never;
    await expect(
      controller.getOfflinePack(req, { tables: ['students'] }),
    ).rejects.toMatchObject({
      code: ErrorCode.RELEASE_OPERATION_DISABLED,
    });
    expect(helper.queryTableSafe).not.toHaveBeenCalled();
  });

  it('serves an admitted offline-pack with the envelope attached', async () => {
    // A profile admitting an offline journey (feature 27 FR-010) is assumed here.
    (assertSyncOfflinePackAdmitted as jest.Mock).mockImplementationOnce(
      () => undefined,
    );
    // Feature 57 FR-016/FR-017: every read carries the verified leaf-school
    // scope, and the pack resumes only from a signed, partition-bound cursor.
    const scope = {
      tenantWide: false,
      organizationIds: ['33333333-3333-4333-8333-333333333333'],
    };
    const helper = {
      resolvePullScope: jest.fn().mockResolvedValue(scope),
      queryTableSafe: jest.fn().mockResolvedValue([{ id: 'c1' }]),
      queryTombstonesSafe: jest.fn(),
    };
    const cursors = { issue: jest.fn().mockReturnValue('signed-cursor-1') };
    const admission = new OfflineEnvelopeAdmissionHelper();
    admission.admit(completeEnvelope(OFFLINE_PACK_JOURNEY));
    const controller = new SyncOfflineController(
      helper as never,
      admission,
      cursors as never,
    );
    const req = {
      user: { sub: PRINCIPAL, tenant_id: TENANT },
      userRoles: ['admin'],
    } as never;
    const out = await controller.getOfflinePack(req, { tables: ['classes'] });
    expect(out.envelope.journey_id).toBe(OFFLINE_PACK_JOURNEY);
    expect(out.data.classes).toEqual([{ id: 'c1' }]);
    expect(helper.resolvePullScope).toHaveBeenCalledWith(
      TENANT,
      PRINCIPAL,
      undefined,
    );
    expect(helper.queryTableSafe).toHaveBeenCalledWith(
      'classes',
      TENANT,
      null,
      scope,
    );
    expect(out.cursor).toBe('signed-cursor-1');
  });
});
