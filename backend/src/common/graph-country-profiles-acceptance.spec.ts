/**
 * Feature 11 D5 acceptance (FR-007 / US-11.3, `BP-RELEASE-RECOVERY-001`):
 * BP-RELEASE-AC-010, BP-BLUEPRINT-0336-R03-AC-001 and
 * BP-BLUEPRINT-0386-R02-AC-001 only. Fixtures drive the shipped
 * country-profile release adapter end to end; each "mutation" flips one
 * admission input of an otherwise admissible fixture and must deny.
 *
 * Written, not yet run (owner order 2026-11-10). The admitting fixtures use a
 * test-only verifier: production ships VERIFIER_NOT_CONFIGURED until ADR-007
 * is accepted, and the last case proves that shipped default denies.
 */
import { CountryProfilesService } from '../settings/country-profiles.service';
import {
  COUNTRY_PROFILE_RELEASE_OPERATIONS,
  countryProfileReleaseException,
  evaluateCountryProfileRelease,
  RELEASE_PROFILE_SOURCE_NOT_CONFIGURED,
  type ActiveReleaseProfileSnapshot,
} from '../settings/country-profiles-release.helper';
import type { PrismaService } from '../prisma/prisma.service';
import { ErrorCode, ERROR_STATUS_MAP } from './errors/error-codes';
import {
  decideEmergencyAction,
  EMERGENCY_AUTHORITY_SCOPE,
  isStrictlyNarrowerScope,
  ORDINARY_PROMOTION_AUTHORITY_SCOPE,
} from './release-recovery/emergency-path.helper';
import {
  RELEASE_FAILURE_CATALOGUE,
  RELEASE_FAILURE_KINDS,
} from './release-recovery/failure-catalogue';
import { decideInitiatedPaymentRecovery } from './release-recovery/initiated-payment-reconciliation.helper';
import {
  RECOVERY_EXERCISE_PHASES,
  validateProfileRecoveryExercise,
  type ProfileRecoveryExercise,
} from './release-recovery/recovery-exercise.validator';
import { planStagedRecovery } from './release-recovery/staged-recovery.helper';
import {
  PROFILE_INVALID_OR_EXPIRED_TOTAL,
  PROFILE_ROLLBACK_REFUSED_TOTAL,
  VERIFIER_NOT_CONFIGURED,
  type ProfileSignatureVerifier,
  type ReleaseArtifactDescriptor,
  type ReleaseProfileEnvelope,
} from './release-recovery/release-recovery.types';

const NOW = Date.parse('2026-11-12T12:00:00.000Z');
const SELECT = COUNTRY_PROFILE_RELEASE_OPERATIONS.SELECT;
const PUBLISH = COUNTRY_PROFILE_RELEASE_OPERATIONS.CATALOGUE_PUBLISH;
const testOnlyVerifier: ProfileSignatureVerifier = () => ({
  valid: true,
  verifier_ref: 'acceptance-fixture',
});

const ARTIFACT: ReleaseArtifactDescriptor = {
  artifact_digest: 'sha256:acceptance-artifact',
  catalogue_digest: 'sha256:acceptance-catalogue',
  catalogue_operation_ids: [
    SELECT,
    PUBLISH,
    'op.fees.pay',
    'op.payments.reconcile',
  ],
  supported_profile_schema_versions: { min: 1, max: 1 },
};

function envelope(
  over: Partial<ReleaseProfileEnvelope> = {},
): ReleaseProfileEnvelope {
  return {
    profile_id: 'acceptance-profile',
    sequence: 3,
    profile_schema_version: 1,
    artifact_digest: ARTIFACT.artifact_digest,
    catalogue_digest: ARTIFACT.catalogue_digest,
    effective_from: '2026-11-01T00:00:00.000Z',
    expires_at: '2026-12-01T00:00:00.000Z',
    state: 'ENABLED',
    operations: [SELECT, 'op.fees.pay'],
    signature_ref: 'sig-acceptance',
    ...over,
  };
}

function snapshot(
  over: Partial<ActiveReleaseProfileSnapshot> = {},
): ActiveReleaseProfileSnapshot {
  return {
    envelope: envelope(),
    artifact: ARTIFACT,
    controlPlane: { status: 'REACHABLE', anti_rollback_high_water_mark: 3 },
    verifier: testOnlyVerifier,
    ...over,
  };
}

const verdictFor = (op: string, snap: ActiveReleaseProfileSnapshot) =>
  evaluateCountryProfileRelease(op, NOW, () => snap);

describe('country profiles acceptance', () => {
  it('BP-RELEASE-AC-010: A compromise/game-day exercise proves detection, emergency', () => {
    // Baseline fixture admits exactly the approved operation.
    expect(verdictFor(SELECT, snapshot())).toMatchObject({ executable: true });
    const approved = [SELECT];

    // 1. Detection: every failure kind maps to a denial and a named signal.
    const injected: Record<
      (typeof RELEASE_FAILURE_KINDS)[number],
      ActiveReleaseProfileSnapshot
    > = {
      SUSPENSION: snapshot({ envelope: envelope({ state: 'SUSPENDED' }) }),
      EMERGENCY_DISABLE: snapshot({
        envelope: envelope({ operations: ['op.fees.pay'] }),
      }),
      MANIFEST_OR_KEY_COMPROMISE: snapshot({
        verifier: () => ({
          valid: false,
          reason: 'SIGNER_REVOKED_OR_UNAUTHORIZED',
        }),
      }),
      CORRUPT_CATALOGUE: snapshot({
        envelope: envelope({ catalogue_digest: 'sha256:tampered' }),
      }),
      PARTIAL_DEPLOYMENT: snapshot({
        artifact: { ...ARTIFACT, artifact_digest: 'sha256:other-instance' },
      }),
      MIGRATION_FAILURE: snapshot({
        envelope: envelope({ profile_schema_version: 2 }),
      }),
      CONFIGURATION_DRIFT: snapshot({
        artifact: { ...ARTIFACT, catalogue_operation_ids: ['op.fees.pay'] },
      }),
      LOST_ACTIVATION_RESPONSE: snapshot({
        envelope: envelope({ sequence: 4 }),
      }),
      CONTROL_PLANE_OUTAGE: snapshot({
        controlPlane: {
          status: 'UNREACHABLE',
          anti_rollback_high_water_mark: 3,
        },
      }),
    };
    const enabledDuring = new Set<string>();
    for (const failure of RELEASE_FAILURE_KINDS) {
      const verdict = verdictFor(SELECT, injected[failure]);
      expect(verdict.executable).toBe(false);
      expect(
        RELEASE_FAILURE_CATALOGUE[failure].detection_signal.length,
      ).toBeGreaterThan(0);
      if (verdict.executable) enabledDuring.add(SELECT);
    }
    // Control-plane unavailability is an authority outage, never healthy.
    expect(verdictFor(SELECT, injected.CONTROL_PLANE_OUTAGE)).toMatchObject({
      authority_unavailable: true,
    });
    expect(
      countryProfileReleaseException(
        verdictFor(SELECT, injected.CONTROL_PLANE_OUTAGE),
      ).getStatus(),
    ).toBe(503);

    // 2. Emergency suspension: narrower than promotion, removes only.
    expect(
      isStrictlyNarrowerScope(
        EMERGENCY_AUTHORITY_SCOPE,
        ORDINARY_PROMOTION_AUTHORITY_SCOPE,
      ),
    ).toBe(true);
    const emergency = decideEmergencyAction(
      {
        kind: 'DISABLE_OPERATIONS',
        intent_id: 'gd-intent',
        profile_id: 'acceptance-profile',
        reason_code: 'KEY_COMPROMISE',
        current_operations: [SELECT, 'op.fees.pay'],
        operations_to_disable: ['op.fees.pay'],
        review_by: '2026-11-13T12:00:00.000Z',
      },
      NOW,
    );
    expect(emergency).toMatchObject({
      accepted: true,
      adds_operations: false,
      activates: false,
    });

    // 3-5. Known-good recovery via a staged successor that enables nothing new.
    const plan = planStagedRecovery(
      {
        artifact: ARTIFACT,
        profile: envelope({
          sequence: 4,
          state: 'STAGED',
          operations: approved,
        }),
      },
      { artifact: ARTIFACT, profile: envelope() },
      { verifier: testOnlyVerifier },
    );
    expect(plan).toMatchObject({
      accepted: true,
      known_good_retained: true,
      restored_operations: approved,
    });

    // 6-7. The recorded exercise passes only with notices, retained history and no healthy outage.
    const phases = Object.fromEntries(
      RECOVERY_EXERCISE_PHASES.map((phase, i) => [
        phase,
        {
          completed_at: `2026-11-12T10:0${i}:00.000Z`,
          receipt_id: `gd-r-${i}`,
        },
      ]),
    );
    const exercise: ProfileRecoveryExercise = {
      exercise_id: 'gd-acceptance',
      profile_id: 'acceptance-profile',
      started_at: '2026-11-12T09:00:00.000Z',
      completed_at: '2026-11-12T11:00:00.000Z',
      failures_introduced: [...RELEASE_FAILURE_KINDS],
      phases,
      approved_operations: approved,
      operations_enabled_during: [...enabledDuring],
      operations_enabled_after: approved,
      business_history: { before: 12, after: 12 },
      audit_history: { before: 30, after: 48 },
      user_notice_sent: true,
      operator_notice_sent: true,
      control_plane_observations: [
        {
          observed_at: '2026-11-12T10:30:00.000Z',
          status: 'UNREACHABLE',
          reported_profile_health: 'UNHEALTHY',
        },
      ],
    };
    expect(validateProfileRecoveryExercise(exercise)).toEqual({
      valid: true,
      errors: [],
    });
    expect(
      validateProfileRecoveryExercise({
        ...exercise,
        operations_enabled_after: [SELECT, PUBLISH],
      }).errors,
    ).toContain('UNAPPROVED_OPERATION_ENABLED');
    expect(
      validateProfileRecoveryExercise({
        ...exercise,
        business_history: { before: 12, after: 11 },
      }).errors,
    ).toContain('BUSINESS_HISTORY_ERASED');
    expect(
      validateProfileRecoveryExercise({ ...exercise, user_notice_sent: false })
        .errors,
    ).toContain('USER_NOTICE_MISSING');
  });

  it('BP-BLUEPRINT-0336-R03-AC-001: Missing/expired/invalidly signed profile and rollback attempts', async () => {
    // Mutation proofs: one flipped input each; the baseline admits.
    const mutations: [string, ActiveReleaseProfileSnapshot, string, string][] =
      [
        [
          'missing',
          snapshot({ envelope: null }),
          'PROFILE_MISSING',
          PROFILE_INVALID_OR_EXPIRED_TOTAL,
        ],
        [
          'malformed',
          snapshot({ envelope: { profile_id: 'x' } }),
          'PROFILE_MALFORMED',
          PROFILE_INVALID_OR_EXPIRED_TOTAL,
        ],
        [
          'expired',
          snapshot({
            envelope: envelope({ expires_at: '2026-11-12T12:00:00.000Z' }),
          }),
          'PROFILE_EXPIRED',
          PROFILE_INVALID_OR_EXPIRED_TOTAL,
        ],
        [
          'not yet effective',
          snapshot({
            envelope: envelope({ effective_from: '2026-11-13T00:00:00.000Z' }),
          }),
          'PROFILE_NOT_YET_EFFECTIVE',
          PROFILE_INVALID_OR_EXPIRED_TOTAL,
        ],
        [
          'invalidly signed',
          snapshot({
            verifier: () => ({ valid: false, reason: 'SIGNATURE_INVALID' }),
          }),
          'SIGNATURE_INVALID',
          PROFILE_INVALID_OR_EXPIRED_TOTAL,
        ],
        [
          'verifier throws',
          snapshot({
            verifier: () => {
              throw new Error('hsm');
            },
          }),
          'VERIFIER_ERROR',
          PROFILE_INVALID_OR_EXPIRED_TOTAL,
        ],
        [
          'rollback attempt',
          snapshot({ envelope: envelope({ sequence: 2 }) }),
          'PROFILE_ROLLBACK_REFUSED',
          PROFILE_ROLLBACK_REFUSED_TOTAL,
        ],
        [
          'anti-rollback unreadable',
          snapshot({
            controlPlane: {
              status: 'REACHABLE',
              anti_rollback_high_water_mark: null,
            },
          }),
          'ANTI_ROLLBACK_STATE_UNKNOWN',
          PROFILE_INVALID_OR_EXPIRED_TOTAL,
        ],
      ];
    for (const [label, snap, refusal, metric] of mutations) {
      const verdict = verdictFor(SELECT, snap);
      expect({ label, ...verdict }).toMatchObject({
        label,
        executable: false,
        refusal,
        metric,
      });
    }
    expect(
      verdictFor(SELECT, snapshot({ envelope: envelope({ sequence: 2 }) }))
        .authority_unavailable,
    ).toBe(false);
    expect(
      countryProfileReleaseException(
        verdictFor(SELECT, snapshot({ envelope: envelope({ sequence: 2 }) })),
      ).getStatus(),
    ).toBe(ERROR_STATUS_MAP[ErrorCode.RELEASE_OPERATION_DISABLED]);

    // Staged recovery restores only the intended compatible pair.
    const knownGood = { artifact: ARTIFACT, profile: envelope() };
    const intended = {
      artifact: ARTIFACT,
      profile: envelope({ sequence: 4, state: 'STAGED' }),
    };
    expect(
      planStagedRecovery(intended, knownGood, { verifier: testOnlyVerifier }),
    ).toMatchObject({
      accepted: true,
      target_artifact_digest: ARTIFACT.artifact_digest,
      target_sequence: 4,
    });
    expect(
      planStagedRecovery(
        {
          ...intended,
          artifact: { ...ARTIFACT, catalogue_digest: 'sha256:x' },
        },
        knownGood,
        { verifier: testOnlyVerifier },
      ),
    ).toMatchObject({
      accepted: false,
      refusal: 'INCOMPATIBLE_PAIR:CATALOGUE_DIGEST_MISMATCH',
    });
    expect(
      planStagedRecovery(
        { ...intended, profile: envelope({ sequence: 2, state: 'STAGED' }) },
        knownGood,
        { verifier: testOnlyVerifier },
      ),
    ).toMatchObject({ accepted: false, refusal: 'ROLLBACK_REFUSED' });

    // The shipped default (ADR-007 unaccepted) denies both feature-11 writes.
    for (const op of [SELECT, PUBLISH]) {
      expect(
        evaluateCountryProfileRelease(
          op,
          NOW,
          RELEASE_PROFILE_SOURCE_NOT_CONFIGURED,
        ),
      ).toMatchObject({ executable: false, authority_unavailable: true });
    }
    expect(
      evaluateCountryProfileRelease(SELECT, NOW, () =>
        snapshot({ verifier: VERIFIER_NOT_CONFIGURED }),
      ),
    ).toMatchObject({
      executable: false,
      refusal: 'VERIFIER_NOT_CONFIGURED',
      authority_unavailable: true,
    });
    const saved = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';
    const service = new CountryProfilesService(
      {} as unknown as PrismaService,
      {} as never,
    );
    await expect(
      service.select(
        { tenantId: 't', actorId: 'a', requestedOrganizationId: 'o' },
        { country_code: 'NG', version: 1, intent_id: 'i' } as never,
      ),
    ).rejects.toMatchObject({ code: ErrorCode.RELEASE_AUTHORITY_UNAVAILABLE });
    process.env.NODE_ENV = saved;
  });

  it('BP-BLUEPRINT-0386-R02-AC-001: Remove operation metadata and revoke a profile during an initiated', () => {
    const metadataRemoved = snapshot({
      envelope: envelope({ operations: ['op.payments.reconcile'] }),
    });
    const revoked = snapshot({ envelope: envelope({ state: 'REVOKED' }) });
    expect(verdictFor(SELECT, metadataRemoved)).toMatchObject({
      executable: false,
      refusal: 'OPERATION_NOT_IN_PROFILE',
    });
    expect(verdictFor(SELECT, revoked)).toMatchObject({
      executable: false,
      refusal: 'PROFILE_NOT_ENABLED',
    });

    const payment = {
      payment_id: 'pay-acc',
      intent_id: 'intent-acc',
      tenant_id: 'tenant-a',
      school_id: 'school-1',
      status: 'PENDING_PROVIDER' as const,
      admitted_at: '2026-11-12T11:00:00.000Z',
    };
    const reconcile = {
      kind: 'RECONCILE_INITIATED_PAYMENT' as const,
      operation_id: 'op.payments.reconcile',
      payment_id: 'pay-acc',
      intent_id: 'intent-acc',
      tenant_id: 'tenant-a',
      school_id: 'school-1',
      action: 'RECORD_FACTUAL_OUTCOME' as const,
    };
    for (const condition of [
      'OPERATION_METADATA_REMOVED',
      'PROFILE_REVOKED',
    ] as const) {
      const context = {
        condition,
        fence_at: '2026-11-12T11:30:00.000Z',
        existing_payment: payment,
        authorized_reconciliation_operation_ids: ['op.payments.reconcile'],
      };
      for (const op of [SELECT, PUBLISH, 'op.fees.pay']) {
        expect(
          decideInitiatedPaymentRecovery(
            { kind: 'NEW_BUSINESS_EFFECT', operation_id: op },
            context,
          ),
        ).toMatchObject({
          outcome: 'DENIED',
          refusal: 'NEW_BUSINESS_EFFECT_DENIED',
        });
      }
      expect(decideInitiatedPaymentRecovery(reconcile, context)).toMatchObject({
        outcome: 'RECONCILIATION_ALLOWED',
        payment_id: 'pay-acc',
        creates_new_effect: false,
      });
      // Mutation: a foreign tenant or a payment admitted after the fence is refused.
      expect(
        decideInitiatedPaymentRecovery(
          { ...reconcile, tenant_id: 'tenant-b' },
          context,
        ),
      ).toMatchObject({ outcome: 'DENIED' });
      expect(
        decideInitiatedPaymentRecovery(reconcile, {
          ...context,
          existing_payment: {
            ...payment,
            admitted_at: '2026-11-12T11:45:00.000Z',
          },
        }),
      ).toMatchObject({ outcome: 'DENIED' });
    }
  });
});
