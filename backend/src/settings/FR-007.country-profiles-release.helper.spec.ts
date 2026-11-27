/**
 * Feature 11 FR-007 / US-11.3 (BP-RELEASE-RECOVERY-001): the country profile
 * select and catalogue publish operations are admitted only by a verified
 * active release profile. Written, not run (owner order 2026-11-10).
 */
import { HttpStatus } from '@nestjs/common';
import { DomainException } from '../common/errors';
import {
  assertCountryProfileOperationReleased,
  COUNTRY_PROFILE_RELEASE_OPERATIONS as OPS,
  countryProfileReleaseException,
  evaluateCountryProfileRelease,
  RELEASE_PROFILE_SOURCE_NOT_CONFIGURED,
  type ActiveReleaseProfileSource,
} from './country-profiles-release.helper';
import { VERIFIER_NOT_CONFIGURED } from '../common/release-recovery/release-recovery.types';
import { releaseFailureForRefusal } from './country-profiles-recovery.helper';

const NOW = Date.UTC(2026, 10, 12);

describe('FR-007 country profile release admission', () => {
  it.each([OPS.SELECT, OPS.CATALOGUE_PUBLISH])(
    'the shipped source denies %s as an authority outage',
    (operation) => {
      const verdict = evaluateCountryProfileRelease(operation, NOW);
      expect(verdict).toMatchObject({
        operation_id: operation,
        executable: false,
        authority_unavailable: true,
        activates: false,
      });
    },
  );

  it('a throwing source is a source error, never healthy', () => {
    const throwing: ActiveReleaseProfileSource = () => {
      throw new Error('store down');
    };
    expect(
      evaluateCountryProfileRelease(OPS.SELECT, NOW, throwing),
    ).toMatchObject({
      executable: false,
      refusal: 'RELEASE_PROFILE_SOURCE_ERROR',
      authority_unavailable: true,
    });
  });

  it('a reachable control plane with an unconfigured verifier still denies with 503', () => {
    const source: ActiveReleaseProfileSource = () => ({
      envelope: { anything: true },
      artifact: null,
      controlPlane: { status: 'REACHABLE', anti_rollback_high_water_mark: 1 },
      verifier: VERIFIER_NOT_CONFIGURED,
    });
    const verdict = evaluateCountryProfileRelease(
      OPS.CATALOGUE_PUBLISH,
      NOW,
      source,
    );
    expect(verdict.executable).toBe(false);
    expect(verdict.authority_unavailable).toBe(true);
  });

  it('maps an outage to 503 RELEASE.AUTHORITY.UNAVAILABLE and a disabled operation to 404', () => {
    const outage = countryProfileReleaseException(
      evaluateCountryProfileRelease(OPS.SELECT, NOW),
    );
    expect(outage).toBeInstanceOf(DomainException);
    expect(outage.code).toBe('RELEASE.AUTHORITY.UNAVAILABLE');
    expect(outage.getStatus()).toBe(HttpStatus.SERVICE_UNAVAILABLE);

    const disabled = countryProfileReleaseException({
      operation_id: OPS.SELECT,
      executable: false,
      refusal: 'OPERATION_NOT_IN_PROFILE',
      authority_unavailable: false,
      metric: null,
      user_state: null,
      activates: false,
    });
    expect(disabled.code).toBe('RELEASE.OPERATION.DISABLED');
    expect(disabled.getStatus()).toBe(HttpStatus.NOT_FOUND);
  });

  it('US-11.3: the assertion throws and logs only operation, refusal and metric', () => {
    const logger = { warn: jest.fn() };
    expect(() =>
      assertCountryProfileOperationReleased(
        logger,
        OPS.SELECT,
        NOW,
        RELEASE_PROFILE_SOURCE_NOT_CONFIGURED,
      ),
    ).toThrow(DomainException);
    expect(logger.warn).toHaveBeenCalledTimes(1);
    const line = String(logger.warn.mock.calls[0][0]);
    expect(line).toContain(`operation=${OPS.SELECT}`);
    expect(line).not.toMatch(/tenant|organization|envelope|signature/i);
  });

  describe('wired recovery paths (lost activation, emergency narrowing, failure catalogue)', () => {
    const artifact = {
      artifact_digest: 'artifact-1',
      catalogue_digest: 'catalogue-1',
      catalogue_operation_ids: [OPS.SELECT, OPS.CATALOGUE_PUBLISH],
      supported_profile_schema_versions: { min: 1, max: 1 },
    };
    const envelope = {
      profile_id: 'profile-1',
      sequence: 3,
      profile_schema_version: 1,
      artifact_digest: 'artifact-1',
      catalogue_digest: 'catalogue-1',
      effective_from: '2026-11-01T00:00:00Z',
      expires_at: '2026-12-01T00:00:00Z',
      state: 'ENABLED' as const,
      operations: [OPS.SELECT, OPS.CATALOGUE_PUBLISH],
      signature_ref: 'sig-1',
    };
    const healthy =
      (
        over: Partial<ReturnType<ActiveReleaseProfileSource>> = {},
      ): ActiveReleaseProfileSource =>
      () => ({
        envelope,
        artifact,
        controlPlane: { status: 'REACHABLE', anti_rollback_high_water_mark: 3 },
        verifier: () => ({ valid: true, verifier_ref: 'test-verifier' }),
        ...over,
      });
    const transition = {
      intent_id: 'intent-1',
      profile_id: 'profile-1',
      prior_state: 'ENABLED' as const,
      requested_state: 'SUSPENDED' as const,
    };

    it('control: the healthy source admits both operations', () => {
      expect(
        evaluateCountryProfileRelease(OPS.SELECT, NOW, healthy()).executable,
      ).toBe(true);
      expect(
        evaluateCountryProfileRelease(OPS.CATALOGUE_PUBLISH, NOW, healthy())
          .executable,
      ).toBe(true);
    });

    it('a lost suspension response resolved to SUSPENDED denies with 404, never reapplied', () => {
      const source = healthy({
        pendingTransition: {
          request: transition,
          observation: {
            profile_id: 'profile-1',
            committed_state: 'SUSPENDED',
            last_transition_intent_id: 'intent-1',
            last_effect_id: 'effect-1',
            intent_in_flight: false,
          },
        },
      });
      const verdict = evaluateCountryProfileRelease(OPS.SELECT, NOW, source);
      expect(verdict).toMatchObject({
        executable: false,
        refusal: 'ACTIVATION_COMMITTED_NOT_ENABLED',
        authority_unavailable: false,
      });
      expect(countryProfileReleaseException(verdict).code).toBe(
        'RELEASE.OPERATION.DISABLED',
      );
    });

    it('a lost response resolved to the prior ENABLED state leaves ordinary admission in charge', () => {
      const source = healthy({
        pendingTransition: {
          request: transition,
          observation: {
            profile_id: 'profile-1',
            committed_state: 'ENABLED',
            last_transition_intent_id: 'intent-0',
            last_effect_id: 'effect-0',
            intent_in_flight: false,
          },
        },
      });
      expect(
        evaluateCountryProfileRelease(OPS.SELECT, NOW, source).executable,
      ).toBe(true);
    });

    it('an in-flight or unreadable lost response is indeterminate and 503', () => {
      for (const observation of [
        null,
        {
          profile_id: 'profile-1',
          committed_state: 'ENABLED' as const,
          last_transition_intent_id: null,
          last_effect_id: null,
          intent_in_flight: true,
        },
      ]) {
        const verdict = evaluateCountryProfileRelease(
          OPS.SELECT,
          NOW,
          healthy({ pendingTransition: { request: transition, observation } }),
        );
        expect(verdict).toMatchObject({
          refusal: 'ACTIVATION_RESPONSE_INDETERMINATE',
          authority_unavailable: true,
        });
      }
    });

    it('an emergency disable removes only the named operation and can never add one', () => {
      const emergency = {
        kind: 'DISABLE_OPERATIONS' as const,
        intent_id: 'emergency-1',
        profile_id: 'profile-1',
        current_operations: [OPS.SELECT, OPS.CATALOGUE_PUBLISH],
        operations_to_disable: [OPS.CATALOGUE_PUBLISH],
        review_by: '2026-11-13T00:00:00Z',
        reason_code: 'INCIDENT',
      };
      const source = healthy({ emergencyAction: emergency });
      expect(
        evaluateCountryProfileRelease(OPS.SELECT, NOW, source).executable,
      ).toBe(true);
      expect(
        evaluateCountryProfileRelease(OPS.CATALOGUE_PUBLISH, NOW, source),
      ).toMatchObject({
        executable: false,
        refusal: 'OPERATION_EMERGENCY_DISABLED',
        authority_unavailable: false,
      });
      const adding = healthy({
        emergencyAction: {
          ...emergency,
          operations_to_add: ['platform.new.operation'],
        },
      });
      expect(
        evaluateCountryProfileRelease(OPS.SELECT, NOW, adding),
      ).toMatchObject({
        executable: false,
        refusal: 'EMERGENCY_ACTION_UNDECIDABLE',
        authority_unavailable: true,
      });
    });

    it('an emergency narrowing past its review-by instant stays in force (fails closed)', () => {
      const source = healthy({
        emergencyAction: {
          kind: 'SUSPEND_PROFILE',
          intent_id: 'emergency-2',
          profile_id: 'profile-1',
          current_operations: [OPS.SELECT],
          review_by: '2026-11-01T00:00:00Z',
          reason_code: 'INCIDENT',
        },
      });
      expect(
        evaluateCountryProfileRelease(OPS.SELECT, NOW, source).executable,
      ).toBe(false);
    });

    it('the denial log names the catalogued failure kind', () => {
      const logger = { warn: jest.fn() };
      const outage = healthy({
        controlPlane: {
          status: 'UNREACHABLE',
          anti_rollback_high_water_mark: 3,
        },
      });
      expect(() =>
        assertCountryProfileOperationReleased(logger, OPS.SELECT, NOW, outage),
      ).toThrow(DomainException);
      expect(String(logger.warn.mock.calls[0][0])).toContain(
        'failure=CONTROL_PLANE_OUTAGE',
      );
      expect(releaseFailureForRefusal('PROFILE_MISSING').failure).toBe(
        'MANIFEST_OR_KEY_COMPROMISE',
      );
      expect(releaseFailureForRefusal('SIGNATURE_INVALID').failure).toBe(
        'MANIFEST_OR_KEY_COMPROMISE',
      );
      expect(
        releaseFailureForRefusal('PROFILE_SCHEMA_INCOMPATIBLE').receipt_kind,
      ).toBe('DEPLOYMENT_RECOVERY_RECEIPT');
    });
  });
});
