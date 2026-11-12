/**
 * US-11.3 independent test (FR-007, BP-RELEASE-AC-010,
 * BP-BLUEPRINT-0336-R03-AC-001, BP-BLUEPRINT-0386-R02-AC-001): "Present an
 * expired profile and a rollback attempt; no operation is executable and the
 * staged recovery restores only the compatible artifact and profile pair."
 * Goes through the runtime wiring in country-profiles-release.helper and
 * country-profiles-recovery.helper. Written, not run (owner order 2026-11-10).
 */
import { HttpStatus } from '@nestjs/common';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { DomainException } from '../common/errors';
import {
  checkEvidenceFiles,
  findRepoRoot,
  type EvidenceFile,
} from '../common/country-profiles/evidence-records.cli';
import type {
  ProfileSignatureVerifier,
  ReleaseArtifactDescriptor,
  ReleaseProfileEnvelope,
} from '../common/release-recovery/release-recovery.types';
import {
  COUNTRY_PROFILE_RELEASE_OPERATIONS as OPS,
  countryProfileReleaseException,
  evaluateCountryProfileRelease,
  type ActiveReleaseProfileSnapshot,
} from './country-profiles-release.helper';
import {
  admitsInitiatedPaymentReconciliation,
  assertCountryProfileStagedRecovery,
  assertInitiatedPaymentReconciliation,
  countryProfileAuthorityCondition,
  decideCountryProfileStagedRecovery,
} from './country-profiles-recovery.helper';

const NOW = Date.UTC(2026, 10, 12, 12);
const RECONCILE_OP = 'finance.payment.reconcile_initiated';

const artifact = (over: Partial<ReleaseArtifactDescriptor> = {}): ReleaseArtifactDescriptor => ({
  artifact_digest: 'artifact-b',
  catalogue_digest: 'catalogue-b',
  catalogue_operation_ids: [OPS.SELECT, OPS.CATALOGUE_PUBLISH],
  supported_profile_schema_versions: { min: 2, max: 3 },
  ...over,
});

const envelope = (over: Partial<ReleaseProfileEnvelope> = {}): ReleaseProfileEnvelope => ({
  profile_id: 'profile-b',
  sequence: 7,
  profile_schema_version: 2,
  artifact_digest: 'artifact-b',
  catalogue_digest: 'catalogue-b',
  effective_from: '2026-11-01T00:00:00Z',
  expires_at: '2026-12-01T00:00:00Z',
  state: 'ENABLED',
  operations: [OPS.SELECT],
  signature_ref: 'sig-ref-b',
  ...over,
});

/** A staged recovery target is STAGED: ENABLED -> ENABLED is not a legal transition. */
const staged = (over: Partial<ReleaseProfileEnvelope> = {}) => envelope({ state: 'STAGED', ...over });

const validVerifier: ProfileSignatureVerifier = () => ({ valid: true, verifier_ref: 'test-verifier' });
const invalidVerifier: ProfileSignatureVerifier = () => ({ valid: false, reason: 'SIGNATURE_INVALID' });

const snapshot = (over: Partial<ActiveReleaseProfileSnapshot> = {}) => () =>
  ({
    envelope: envelope(),
    artifact: artifact(),
    controlPlane: { status: 'REACHABLE', anti_rollback_high_water_mark: 7 },
    verifier: validVerifier,
    ...over,
  }) as ActiveReleaseProfileSnapshot;

const executableCount = (source: () => ActiveReleaseProfileSnapshot) =>
  Object.values(OPS).filter((op) => evaluateCountryProfileRelease(op, NOW, source).executable).length;

describe('US-11.3 recover a country profile activation safely', () => {
  it('control: a verified, current, compatible profile admits exactly its listed operation', () => {
    expect(evaluateCountryProfileRelease(OPS.SELECT, NOW, snapshot()).executable).toBe(true);
    expect(evaluateCountryProfileRelease(OPS.CATALOGUE_PUBLISH, NOW, snapshot())).toMatchObject({
      executable: false,
      refusal: 'OPERATION_NOT_IN_PROFILE',
    });
  });

  describe('BP-BLUEPRINT-0336-R03-AC-001: missing, expired, invalidly signed and rolled-back profiles', () => {
    it.each([
      ['missing', snapshot({ envelope: null }), 'PROFILE_MISSING'],
      ['expired', snapshot({ envelope: envelope({ expires_at: '2026-11-10T00:00:00Z' }) }), 'PROFILE_EXPIRED'],
      ['invalidly signed', snapshot({ verifier: invalidVerifier }), 'SIGNATURE_INVALID'],
      [
        'rolled back to an older sequence',
        snapshot({ envelope: envelope({ sequence: 5 }) }),
        'PROFILE_ROLLBACK_REFUSED',
      ],
      [
        'rolled back to an incompatible artifact',
        snapshot({ artifact: artifact({ supported_profile_schema_versions: { min: 3, max: 3 } }) }),
        'PROFILE_SCHEMA_INCOMPATIBLE',
      ],
    ])('a %s profile exposes zero executable operations', (_label, source, refusal) => {
      expect(executableCount(source)).toBe(0);
      expect(evaluateCountryProfileRelease(OPS.SELECT, NOW, source)).toMatchObject({
        executable: false,
        refusal,
        user_state: 'SERVICE_PAUSED',
        activates: false,
      });
    });

    it('a rollback refusal is counted on the rollback metric', () => {
      const verdict = evaluateCountryProfileRelease(
        OPS.SELECT,
        NOW,
        snapshot({ envelope: envelope({ sequence: 5 }) }),
      );
      expect(verdict.metric).toBe('profile_rollback_refused_total');
    });

    const knownGood = { artifact: artifact({ artifact_digest: 'artifact-a', catalogue_digest: 'catalogue-a' }), profile: envelope({ profile_id: 'profile-a', sequence: 6, artifact_digest: 'artifact-a', catalogue_digest: 'catalogue-a', operations: [OPS.SELECT, OPS.CATALOGUE_PUBLISH] }) };

    it('a staged recovery restores only the compatible artifact/profile pair', () => {
      const plan = decideCountryProfileStagedRecovery(
        { artifact: artifact(), profile: staged() },
        knownGood,
        { verifier: validVerifier },
      );
      expect(plan).toMatchObject({
        accepted: true,
        target_artifact_digest: 'artifact-b',
        target_profile_id: 'profile-b',
        restored_operations: [OPS.SELECT],
        known_good_retained: true,
        activates: false,
      });
    });

    it.each([
      ['an artifact/profile digest mismatch', { artifact: artifact({ artifact_digest: 'artifact-c' }), profile: staged() }, 'INCOMPATIBLE_PAIR:ARTIFACT_DIGEST_MISMATCH'],
      ['an incompatible schema', { artifact: artifact({ supported_profile_schema_versions: { min: 3, max: 3 } }), profile: staged() }, 'INCOMPATIBLE_PAIR:PROFILE_SCHEMA_INCOMPATIBLE'],
      ['a sequence downgrade', { artifact: artifact(), profile: staged({ sequence: 4 }) }, 'ROLLBACK_REFUSED'],
      ['a revoked target', { artifact: artifact(), profile: staged({ state: 'REVOKED' }) }, 'TARGET_TERMINAL_STATE'],
    ])('a staged recovery to %s is refused with the registered response', (_label, target, refusal) => {
      expect(decideCountryProfileStagedRecovery(target, knownGood, { verifier: validVerifier })).toMatchObject({
        accepted: false,
        refusal,
      });
      let thrown: unknown;
      try {
        assertCountryProfileStagedRecovery(target, knownGood, { verifier: validVerifier });
      } catch (error) {
        thrown = error;
      }
      expect(thrown).toBeInstanceOf(DomainException);
      expect((thrown as DomainException).code).toBe('RELEASE.OPERATION.DISABLED');
    });

    it('a staged recovery without a configured verifier is an authority outage, never a restore', () => {
      expect(() =>
        assertCountryProfileStagedRecovery({ artifact: artifact(), profile: staged() }, knownGood),
      ).toThrow(expect.objectContaining({ code: 'RELEASE.AUTHORITY.UNAVAILABLE' }));
    });
  });

  describe('BP-BLUEPRINT-0386-R02-AC-001: revoke a profile during an initiated payment', () => {
    const payment = {
      payment_id: 'pay-1',
      intent_id: 'intent-1',
      tenant_id: 'tenant-1',
      school_id: 'school-1',
      status: 'PENDING_PROVIDER' as const,
      admitted_at: '2026-11-12T09:00:00Z',
    };
    const reconcile = {
      kind: 'RECONCILE_INITIATED_PAYMENT' as const,
      operation_id: RECONCILE_OP,
      payment_id: 'pay-1',
      intent_id: 'intent-1',
      tenant_id: 'tenant-1',
      school_id: 'school-1',
      action: 'QUERY_PROVIDER_STATUS' as const,
    };
    const fenced = (condition: 'PROFILE_REVOKED' | 'PROFILE_SUSPENDED') => ({
      condition,
      fence_at: '2026-11-12T10:00:00Z',
      existing_payment: payment,
      authorized_reconciliation_operation_ids: [RECONCILE_OP],
    });

    it('the revoked profile itself exposes no operation', () => {
      const source = snapshot({ envelope: envelope({ state: 'REVOKED' }) });
      expect(executableCount(source)).toBe(0);
      expect(countryProfileAuthorityCondition('REVOKED', { status: 'REACHABLE', anti_rollback_high_water_mark: 7 }, true)).toBe('PROFILE_REVOKED');
    });

    it.each(['PROFILE_REVOKED', 'PROFILE_SUSPENDED'] as const)(
      'while %s, a new business effect is denied',
      (condition) => {
        const request = { kind: 'NEW_BUSINESS_EFFECT' as const, operation_id: 'finance.payment.initiate' };
        expect(admitsInitiatedPaymentReconciliation(request, fenced(condition))).toBe(false);
        expect(() => assertInitiatedPaymentReconciliation(request, fenced(condition))).toThrow(
          expect.objectContaining({ code: 'RELEASE.OPERATION.DISABLED' }),
        );
      },
    );

    it.each(['PROFILE_REVOKED', 'PROFILE_SUSPENDED'] as const)(
      'while %s, the narrow reconciliation of the existing initiated payment is admitted',
      (condition) => {
        expect(admitsInitiatedPaymentReconciliation(reconcile, fenced(condition))).toBe(true);
        expect(assertInitiatedPaymentReconciliation(reconcile, fenced(condition))).toMatchObject({
          payment_id: 'pay-1',
          creates_new_effect: false,
          new_effect_id: null,
        });
      },
    );

    it('a reconciliation for another school or a payment admitted after the fence is denied', () => {
      expect(
        admitsInitiatedPaymentReconciliation({ ...reconcile, school_id: 'school-2' }, fenced('PROFILE_REVOKED')),
      ).toBe(false);
      expect(
        admitsInitiatedPaymentReconciliation(reconcile, {
          ...fenced('PROFILE_REVOKED'),
          existing_payment: { ...payment, admitted_at: '2026-11-12T11:00:00Z' },
        }),
      ).toBe(false);
    });

    it('with no catalogued reconciliation operation (LB-09 unassigned) nothing is admitted', () => {
      expect(
        admitsInitiatedPaymentReconciliation(reconcile, {
          ...fenced('PROFILE_REVOKED'),
          authorized_reconciliation_operation_ids: undefined,
        }),
      ).toBe(false);
    });
  });

  describe('control-plane outage is never healthy', () => {
    it.each(['UNREACHABLE', 'UNKNOWN'] as const)('a %s control plane denies every operation as 503', (status) => {
      const source = snapshot({ controlPlane: { status, anti_rollback_high_water_mark: 7 } });
      expect(executableCount(source)).toBe(0);
      const verdict = evaluateCountryProfileRelease(OPS.SELECT, NOW, source);
      expect(verdict.authority_unavailable).toBe(true);
      expect(countryProfileAuthorityCondition('ENABLED', { status, anti_rollback_high_water_mark: 7 }, true)).toBe(
        'CONTROL_PLANE_UNAVAILABLE',
      );
      expect(countryProfileAuthorityCondition('ENABLED', null, true)).toBe('CONTROL_PLANE_UNAVAILABLE');
    });

    it('a lost activation response that cannot be read back is indeterminate and 503', () => {
      const source = snapshot({
        pendingTransition: {
          request: { intent_id: 'i-1', profile_id: 'profile-b', prior_state: 'STAGED', requested_state: 'ENABLED' },
          observation: null,
        },
      });
      const verdict = evaluateCountryProfileRelease(OPS.SELECT, NOW, source);
      expect(verdict).toMatchObject({ executable: false, refusal: 'ACTIVATION_RESPONSE_INDETERMINATE', authority_unavailable: true });
    });
  });

  describe('BP-RELEASE-AC-010: the game-day exercise record', () => {
    const repoRoot = findRepoRoot(__dirname);
    (repoRoot ? it : it.skip)('the complete example validates and a missing receipt is rejected', () => {
      const relPath = 'docs/product/country-evidence/examples/profile-recovery-exercise.example.json';
      const bytes = fs.readFileSync(path.join(repoRoot as string, relPath));
      const ok = checkEvidenceFiles([{ relPath, bytes }]);
      expect(ok.failures).toEqual([]);
      expect(ok.infos).toEqual([]);

      const body = JSON.parse(bytes.toString('utf8'));
      body.evidential = true;
      body.status = 'EVIDENCED';
      delete body.non_evidential_notice;
      body.record.phases.KNOWN_GOOD_RECOVERY.receipt_id = '';
      const broken: EvidenceFile = {
        relPath: 'docs/product/country-evidence/profile-recovery-exercise/gameday.json',
        bytes: Buffer.from(JSON.stringify(body)),
      };
      const result = checkEvidenceFiles([broken]);
      expect(result.failures).toContainEqual({
        relPath: broken.relPath,
        rule: 'PROFILE_RECOVERY_EXERCISE.PHASE_RECEIPT_MISSING:KNOWN_GOOD_RECOVERY',
      });
    });
  });

  it('an outage maps to HTTP 503 and never to a success', () => {
    const verdict = evaluateCountryProfileRelease(
      OPS.SELECT,
      NOW,
      snapshot({ controlPlane: { status: 'UNKNOWN', anti_rollback_high_water_mark: null } }),
    );
    expect(verdict.executable).toBe(false);
    const exception = countryProfileReleaseException(verdict);
    expect(exception.code).toBe('RELEASE.AUTHORITY.UNAVAILABLE');
    expect(exception.getStatus()).toBe(HttpStatus.SERVICE_UNAVAILABLE);
  });
});
