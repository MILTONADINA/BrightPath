/**
 * FR-007 / US-11.3 (`BP-RELEASE-RECOVERY-001`) behaviour tests for the
 * NON-ACTIVATING release-recovery decision helpers. Written, not yet run
 * (owner order 2026-11-10: tests run after the whole platform is coded).
 */
import {
  decideEmergencyAction,
  EMERGENCY_AUTHORITY_SCOPE,
  isStrictlyNarrowerScope,
  ORDINARY_PROMOTION_AUTHORITY_SCOPE,
  reconcileLostActivationResponse,
} from './emergency-path.helper';
import {
  RELEASE_FAILURE_CATALOGUE,
  RELEASE_FAILURE_KINDS,
} from './failure-catalogue';
import { decideInitiatedPaymentRecovery } from './initiated-payment-reconciliation.helper';
import { evaluateExecutableOperations } from './profile-admission.helper';
import {
  ProfileRecoveryExercise,
  RECOVERY_EXERCISE_PHASES,
  validateProfileRecoveryExercise,
} from './recovery-exercise.validator';
import {
  NO_EXECUTABLE_OPERATIONS,
  PROFILE_INVALID_OR_EXPIRED_TOTAL,
  PROFILE_ROLLBACK_REFUSED_TOTAL,
  ProfileSignatureVerifier,
  ReleaseArtifactDescriptor,
  ReleaseProfileEnvelope,
  SERVICE_PAUSED_USER_STATE,
} from './release-recovery.types';
import { planStagedRecovery } from './staged-recovery.helper';

const NOW = Date.parse('2026-11-12T12:00:00.000Z');
const acceptAll: ProfileSignatureVerifier = () => ({
  valid: true,
  verifier_ref: 'test-verifier',
});
const rejectAll: ProfileSignatureVerifier = () => ({
  valid: false,
  reason: 'SIGNATURE_INVALID',
});
const reachable = (mark: number) => ({
  status: 'REACHABLE' as const,
  anti_rollback_high_water_mark: mark,
});

const artifact: ReleaseArtifactDescriptor = {
  artifact_digest: 'sha256:artifact-a',
  catalogue_digest: 'sha256:catalogue-a',
  catalogue_operation_ids: [
    'op.attendance.mark',
    'op.fees.pay',
    'op.profile.select',
  ],
  supported_profile_schema_versions: { min: 1, max: 2 },
};
const profile = (
  over: Partial<ReleaseProfileEnvelope> = {},
): ReleaseProfileEnvelope => ({
  profile_id: 'profile-1',
  sequence: 5,
  profile_schema_version: 1,
  artifact_digest: artifact.artifact_digest,
  catalogue_digest: artifact.catalogue_digest,
  effective_from: '2026-11-01T00:00:00.000Z',
  expires_at: '2026-12-01T00:00:00.000Z',
  state: 'ENABLED',
  operations: ['op.attendance.mark', 'op.fees.pay'],
  signature_ref: 'sig-ref-1',
  ...over,
});

describe('FR-007 US-11.3 release recovery decision helpers', () => {
  describe('BP-BLUEPRINT-0336-R03-AC-001: Missing/expired/invalidly signed profile and rollback attempts', () => {
    const refusedCases: [
      string,
      unknown,
      ProfileSignatureVerifier | undefined,
      number,
      string,
    ][] = [
      ['missing', null, acceptAll, 5, PROFILE_INVALID_OR_EXPIRED_TOTAL],
      [
        'expired',
        profile({ expires_at: '2026-11-10T00:00:00.000Z' }),
        acceptAll,
        5,
        PROFILE_INVALID_OR_EXPIRED_TOTAL,
      ],
      [
        'invalidly signed',
        profile(),
        rejectAll,
        5,
        PROFILE_INVALID_OR_EXPIRED_TOTAL,
      ],
      [
        'unverifiable by default',
        profile(),
        undefined,
        5,
        PROFILE_INVALID_OR_EXPIRED_TOTAL,
      ],
      [
        'rolled back',
        profile({ sequence: 4 }),
        acceptAll,
        5,
        PROFILE_ROLLBACK_REFUSED_TOTAL,
      ],
      [
        'schema incompatible',
        profile({ profile_schema_version: 3 }),
        acceptAll,
        5,
        PROFILE_INVALID_OR_EXPIRED_TOTAL,
      ],
      [
        'catalogue mismatched',
        profile({ catalogue_digest: 'sha256:other' }),
        acceptAll,
        5,
        PROFILE_INVALID_OR_EXPIRED_TOTAL,
      ],
    ];
    it.each(refusedCases)(
      'a %s profile exposes no executable operation',
      (_label, envelope, verifier, mark, metric) => {
        const decision = evaluateExecutableOperations(
          envelope,
          artifact,
          NOW,
          verifier,
          reachable(mark),
        );
        expect(decision.admitted).toBe(false);
        expect(decision.executable_operations).toEqual(
          NO_EXECUTABLE_OPERATIONS,
        );
        expect(decision).toMatchObject({
          user_state: SERVICE_PAUSED_USER_STATE,
          metric,
          activates: false,
        });
      },
    );

    it.each(['UNREACHABLE', 'UNKNOWN'] as const)(
      'control plane %s is never a healthy profile',
      (status) => {
        const decision = evaluateExecutableOperations(
          profile(),
          artifact,
          NOW,
          acceptAll,
          {
            status,
            anti_rollback_high_water_mark: 5,
          },
        );
        expect(decision.admitted).toBe(false);
        expect(decision.executable_operations).toHaveLength(0);
      },
    );

    it('a valid profile yields only a subset of the artifact catalogue', () => {
      const decision = evaluateExecutableOperations(
        profile(),
        artifact,
        NOW,
        acceptAll,
        reachable(5),
      );
      expect(decision.admitted).toBe(true);
      expect(decision.executable_operations).toEqual([
        'op.attendance.mark',
        'op.fees.pay',
      ]);
      const outside = evaluateExecutableOperations(
        profile({ operations: ['op.attendance.mark', 'op.not.in.catalogue'] }),
        artifact,
        NOW,
        acceptAll,
        reachable(5),
      );
      expect(outside.executable_operations).toHaveLength(0);
    });

    it('a staged recovery restores only the intended compatible artifact/profile combination', () => {
      const knownGood = { artifact, profile: profile() };
      const target = {
        artifact,
        profile: profile({
          sequence: 6,
          state: 'STAGED',
          operations: ['op.attendance.mark'],
        }),
      };
      const plan = planStagedRecovery(target, knownGood, {
        verifier: acceptAll,
      });
      expect(plan).toMatchObject({
        accepted: true,
        target_sequence: 6,
        known_good_retained: true,
        activates: false,
      });

      expect(planStagedRecovery(target, knownGood)).toMatchObject({
        accepted: false,
        refusal: 'VERIFIER_NOT_CONFIGURED',
      });
      const otherArtifact = {
        ...artifact,
        artifact_digest: 'sha256:artifact-b',
      };
      expect(
        planStagedRecovery(
          { artifact: otherArtifact, profile: target.profile },
          knownGood,
          { verifier: acceptAll },
        ),
      ).toMatchObject({
        accepted: false,
        refusal: 'INCOMPATIBLE_PAIR:ARTIFACT_DIGEST_MISMATCH',
      });
      expect(
        planStagedRecovery(
          { artifact, profile: profile({ sequence: 4, state: 'STAGED' }) },
          knownGood,
          { verifier: acceptAll },
        ),
      ).toMatchObject({ accepted: false, refusal: 'ROLLBACK_REFUSED' });
      expect(
        planStagedRecovery(
          { artifact, profile: profile({ sequence: 6, state: 'REVOKED' }) },
          knownGood,
          { verifier: acceptAll },
        ),
      ).toMatchObject({ accepted: false, refusal: 'TARGET_TERMINAL_STATE' });
      expect(
        planStagedRecovery(
          {
            artifact,
            profile: profile({
              sequence: 6,
              state: 'STAGED',
              operations: ['op.profile.select'],
            }),
          },
          knownGood,
          { verifier: acceptAll },
        ),
      ).toMatchObject({
        accepted: false,
        refusal: 'TARGET_ENABLES_NEW_OPERATIONS',
      });
      expect(
        planStagedRecovery(target, knownGood, {
          verifier: acceptAll,
          retire_known_good: true,
        }),
      ).toMatchObject({
        accepted: false,
        refusal: 'KNOWN_GOOD_TRUST_ROOT_WOULD_BE_DESTROYED',
      });
    });
  });

  describe('BP-BLUEPRINT-0386-R02-AC-001: Remove operation metadata and revoke a profile during an initiated', () => {
    const payment = {
      payment_id: 'pay-1',
      intent_id: 'intent-1',
      tenant_id: 'tenant-a',
      school_id: 'school-1',
      status: 'INITIATED' as const,
      admitted_at: '2026-11-12T11:00:00.000Z',
    };
    const reconcile = {
      kind: 'RECONCILE_INITIATED_PAYMENT' as const,
      operation_id: 'op.payments.reconcile',
      payment_id: 'pay-1',
      intent_id: 'intent-1',
      tenant_id: 'tenant-a',
      school_id: 'school-1',
      action: 'QUERY_PROVIDER_STATUS' as const,
    };
    const context = (
      condition: 'OPERATION_METADATA_REMOVED' | 'PROFILE_REVOKED',
    ) => ({
      condition,
      fence_at: '2026-11-12T11:30:00.000Z',
      existing_payment: payment,
      authorized_reconciliation_operation_ids: ['op.payments.reconcile'],
    });

    it.each(['OPERATION_METADATA_REMOVED', 'PROFILE_REVOKED'] as const)(
      '%s: deny new business effects while a narrowly authorized reconciliation can resolve that existing payment',
      (condition) => {
        expect(
          decideInitiatedPaymentRecovery(
            { kind: 'NEW_BUSINESS_EFFECT', operation_id: 'op.fees.pay' },
            context(condition),
          ),
        ).toEqual({ outcome: 'DENIED', refusal: 'NEW_BUSINESS_EFFECT_DENIED' });
        expect(
          decideInitiatedPaymentRecovery(reconcile, context(condition)),
        ).toMatchObject({
          outcome: 'RECONCILIATION_ALLOWED',
          payment_id: 'pay-1',
          creates_new_effect: false,
          new_effect_id: null,
        });
      },
    );

    it('refuses reconciliation for another school, a later payment or an unlisted operation', () => {
      const base = context('PROFILE_REVOKED');
      expect(
        decideInitiatedPaymentRecovery(
          { ...reconcile, school_id: 'school-2' },
          base,
        ),
      ).toMatchObject({ refusal: 'PAYMENT_SCOPE_MISMATCH' });
      expect(
        decideInitiatedPaymentRecovery(reconcile, {
          ...base,
          existing_payment: {
            ...payment,
            admitted_at: '2026-11-12T11:45:00.000Z',
          },
        }),
      ).toMatchObject({ refusal: 'PAYMENT_ADMITTED_AFTER_FENCE' });
      expect(
        decideInitiatedPaymentRecovery(reconcile, {
          ...base,
          authorized_reconciliation_operation_ids: undefined,
        }),
      ).toMatchObject({ refusal: 'RECONCILIATION_OPERATION_NOT_AUTHORIZED' });
    });
  });

  describe('BP-RELEASE-AC-010: A compromise/game-day exercise proves detection, emergency', () => {
    it('every listed failure has a frozen record that enables nothing', () => {
      expect(Array.from(RELEASE_FAILURE_KINDS).length).toBeGreaterThan(0);
      for (const failure of RELEASE_FAILURE_KINDS) {
        const record = RELEASE_FAILURE_CATALOGUE[failure];
        expect(Object.isFrozen(record)).toBe(true);
        expect(record).toMatchObject({
          failure,
          receipt_immutable: true,
          enables_new_operations: false,
        });
        expect(record.detection_signal.length).toBeGreaterThan(0);
      }
    });

    it('the emergency path is narrower than promotion, only removes operations and carries review-by', () => {
      expect(
        isStrictlyNarrowerScope(
          EMERGENCY_AUTHORITY_SCOPE,
          ORDINARY_PROMOTION_AUTHORITY_SCOPE,
        ),
      ).toBe(true);
      const request = {
        kind: 'DISABLE_OPERATIONS' as const,
        intent_id: 'i-1',
        profile_id: 'profile-1',
        reason_code: 'KEY_COMPROMISE',
        current_operations: ['op.attendance.mark', 'op.fees.pay'],
        operations_to_disable: ['op.fees.pay'],
        review_by: '2026-11-13T12:00:00.000Z',
      };
      expect(decideEmergencyAction(request, NOW)).toMatchObject({
        accepted: true,
        remaining_operations: ['op.attendance.mark'],
        adds_operations: false,
        on_review_expiry: 'REMAINS_IN_FORCE_REVIEW_REQUIRED',
      });
      expect(
        decideEmergencyAction(
          { ...request, operations_to_add: ['op.profile.select'] },
          NOW,
        ),
      ).toMatchObject({
        accepted: false,
        refusal: 'EMERGENCY_PATH_CANNOT_ADD_OPERATIONS',
      });
      expect(
        decideEmergencyAction(
          { ...request, review_by: '2026-11-11T00:00:00.000Z' },
          NOW,
        ),
      ).toMatchObject({ accepted: false, refusal: 'REVIEW_BY_NOT_IN_FUTURE' });
    });

    it('a lost activation response resolves to the committed state without reapplying', () => {
      const request = {
        intent_id: 'i-1',
        profile_id: 'profile-1',
        prior_state: 'STAGED' as const,
        requested_state: 'ENABLED' as const,
      };
      const observed = {
        profile_id: 'profile-1',
        last_transition_intent_id: 'i-1',
        last_effect_id: 'e-1',
        intent_in_flight: false,
      };
      expect(
        reconcileLostActivationResponse(request, {
          ...observed,
          committed_state: 'ENABLED',
        }),
      ).toEqual({
        outcome: 'RESOLVED_NEW_STATE',
        committed_state: 'ENABLED',
        effect_id: 'e-1',
        reapply_transition: false,
      });
      expect(
        reconcileLostActivationResponse(request, {
          ...observed,
          committed_state: 'STAGED',
          last_transition_intent_id: 'i-0',
        }),
      ).toMatchObject({
        outcome: 'RESOLVED_PRIOR_STATE',
        reapply_transition: false,
      });
      expect(reconcileLostActivationResponse(request, null)).toMatchObject({
        outcome: 'INDETERMINATE',
        reapply_transition: false,
      });
    });

    const phases = Object.fromEntries(
      RECOVERY_EXERCISE_PHASES.map((phase, i) => [
        phase,
        { completed_at: `2026-11-12T10:0${i}:00.000Z`, receipt_id: `r-${i}` },
      ]),
    );
    const exercise: ProfileRecoveryExercise = {
      exercise_id: 'gd-1',
      profile_id: 'profile-1',
      started_at: '2026-11-12T09:00:00.000Z',
      completed_at: '2026-11-12T11:00:00.000Z',
      failures_introduced: [...RELEASE_FAILURE_KINDS],
      phases,
      approved_operations: ['op.attendance.mark'],
      operations_enabled_during: ['op.attendance.mark'],
      operations_enabled_after: ['op.attendance.mark'],
      business_history: { before: 10, after: 10 },
      audit_history: { before: 40, after: 55 },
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

    it('accepts a complete exercise and rejects unapproved enablement, erased history or a healthy outage', () => {
      expect(validateProfileRecoveryExercise(exercise)).toEqual({
        valid: true,
        errors: [],
      });
      expect(
        validateProfileRecoveryExercise({
          ...exercise,
          operations_enabled_after: ['op.fees.pay'],
        }).errors,
      ).toContain('UNAPPROVED_OPERATION_ENABLED');
      expect(
        validateProfileRecoveryExercise({
          ...exercise,
          audit_history: { before: 40, after: 39 },
        }).errors,
      ).toContain('AUDIT_HISTORY_ERASED');
      expect(
        validateProfileRecoveryExercise({
          ...exercise,
          control_plane_observations: [
            {
              observed_at: '2026-11-12T10:30:00.000Z',
              status: 'UNKNOWN',
              reported_profile_health: 'HEALTHY',
            },
          ],
        }).errors,
      ).toContain('CONTROL_PLANE_UNAVAILABILITY_TREATED_AS_HEALTHY');
    });
  });
});
