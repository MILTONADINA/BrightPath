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

const REQ = 'BP-BLUEPRINT-0017-001';

describe('feature 39 offline envelope rows', () => {
  it(`${REQ} FR-001: an envelope missing any required part is rejected at admission and an unadmitted journey is denied before any read`, async () => {
    const parts = [
      'preload_authority',
      'partition',
      'versions',
      'limits',
      'stale_state',
      'custody',
      'logout_recovery',
    ] as const;
    for (const part of parts) {
      const env = completeEnvelope();
      delete (env as Record<string, unknown>)[part];
      const { registry, result } = admitOfflineEnvelope(new Map(), env);
      expect({
        part,
        admitted: result.admitted,
        missing: result.missing,
      }).toEqual({ part, admitted: false, missing: [part] });
      expect(registry.size).toBe(0);
    }
    expect(
      admitOfflineEnvelope(new Map(), completeEnvelope()).result.admitted,
    ).toBe(true);
    expect(COMPILED_OFFLINE_ENVELOPES).toHaveLength(0);
    const service = { preload: jest.fn() };
    const controller = new OfflinePreloadController(
      service as never,
      new OfflineEnvelopeAdmissionHelper(),
    );
    await expect(
      controller.preload({
        user: { sub: PRINCIPAL, tenant_id: TENANT },
      } as never),
    ).rejects.toMatchObject({
      code: ErrorCode.RELEASE_OPERATION_DISABLED,
    });
    expect(service.preload).not.toHaveBeenCalled();
  });

  it(`${REQ} FR-002: only the named portion is served, local intent is labelled local pending and nothing outside it is promised`, () => {
    const helper = new OfflineEnvelopeAdmissionHelper();
    helper.admit(completeEnvelope(OFFLINE_PRELOAD_JOURNEY));
    const summary = helper.requireAdmitted(
      OFFLINE_PRELOAD_JOURNEY,
      PRINCIPAL,
      TENANT,
    );
    expect(summary.local_result_label).toBe('LOCAL_PENDING');
    expect(summary.stale_state).toEqual({
      max_age_seconds: 3600,
      on_stale: 'LOCK',
    });
    expect(summary.device_loss_rpo_statement).toMatch(
      /lost if this device is lost/,
    );
    // The pack journey was not named by any admitted envelope: nothing is promised for it.
    expect(() =>
      helper.requireAdmitted(OFFLINE_PACK_JOURNEY, PRINCIPAL, TENANT),
    ).toThrow(DomainException);
    // A different principal or tenant is outside the named partition.
    expect(() =>
      helper.requireAdmitted(OFFLINE_PRELOAD_JOURNEY, 'someone-else', TENANT),
    ).toThrow(DomainException);
  });
});
