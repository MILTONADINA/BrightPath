/**
 * BPB-SECURITY-PRINCIPAL-THREAT D5 acceptance: each Gherkin scenario of
 * features/feature-82-security-principal-threat.md exercised through the D2
 * policy helper and the D3 server wiring together (no I/O, no clock).
 */
import { HttpStatus } from '@nestjs/common';
import {
  BASELINE_THREAT_CLASSES,
  SHARED_DEVICE_SENSITIVE_THREATS,
  TRUST_BOUNDARIES,
  authorityFromSnapshot,
  callbackContractSatisfied,
  createAuthorizationSnapshot,
  evaluateJourneyAdmission,
  evaluateMissingInventory,
  localPresenceGrantsNothing,
  nativeSignalAuthority,
  securityLifecycleState,
  type JourneyThreatInventory,
  type OperationRequest,
} from './graph-security-principal-threat-policy-helper';
import {
  assertSupportElevationNotExpired,
  computeSupportElevationExpiry,
  reauthRequiredException,
} from '../auth/security-principal-threat.helper';
import { ErrorCode } from './errors/error-codes';

const NOW = new Date('2026-11-10T09:00:00.000Z');
const at = (min: number) => new Date(NOW.getTime() + min * 60_000);
const TENANT = '11111111-1111-4111-8111-111111111111';
const LEAF_1 = '33333333-3333-4333-8333-333333333331';
const LEAF_2 = '33333333-3333-4333-8333-333333333332';
const RECORD = '44444444-4444-4444-8444-444444444444';

const OPERATION: OperationRequest = {
  operationId: 'staff.record.update',
  capability: 'staff.record.update',
  tenantId: TENANT,
  organizationId: LEAF_1,
  resourceId: RECORD,
};

function healthInventory(
  patch: Partial<JourneyThreatInventory> = {},
): JourneyThreatInventory {
  return {
    journeyId: 'J-CLINIC-VISIT',
    version: 1,
    assets: ['IDENTITY', 'HEALTH_RECORD'],
    actors: ['nurse'],
    subjects: [{ kind: 'student', minor: true }],
    deviceContexts: ['SHARED_DEVICE'],
    threats: [...BASELINE_THREAT_CLASSES, ...SHARED_DEVICE_SENSITIVE_THREATS],
    boundariesCrossed: TRUST_BOUNDARIES.map((b) => b.name),
    capabilityOwner: 'clinic.visit.record',
    reviewReceipt: 'spec-review-receipt',
    ...patch,
  };
}

function thrownBy(fn: () => unknown) {
  try {
    fn();
  } catch (error) {
    return error as { getStatus(): number; getResponse(): unknown };
  }
  throw new Error('expected a throw');
}

describe('BPB-SECURITY-PRINCIPAL-THREAT acceptance', () => {
  it('BP-BLUEPRINT-0416-AC-001 Approved security draft heading without journey evidence confers nothing', () => {
    const verdict = securityLifecycleState({
      requirementId: 'BP-BLUEPRINT-0416-001',
      journeyId: 'J-CLINIC-VISIT',
      documentStatus: 'APPROVED',
      inventory: healthInventory(),
    });
    expect(verdict.capabilityCreated).toBe(false);
    expect(verdict.releaseReady).toBe(false);
    expect(verdict.missing).toEqual(['journey_evidence', 'accepted_decision']);
  });

  it('BP-BLUEPRINT-0417-AC-001 Health-data journey on a shared device without an inventory is caught before admission', () => {
    const refused = evaluateMissingInventory('J-CLINIC-VISIT');
    expect(refused.admitted).toBe(false);
    expect(refused.missing).toEqual(
      expect.arrayContaining([
        'assets',
        'actors',
        'subjects',
        'SHARED_DEVICE_CUSTODY',
        'SENSITIVE_DISCLOSURE',
        'capability_owner',
      ]),
    );
    expect(evaluateJourneyAdmission(healthInventory()).admitted).toBe(true);
  });

  it('BP-BLUEPRINT-0418-AC-001 Valid TLS, RLS and signed URL do not authorize the wrong principal or resource', () => {
    const snapshot = createAuthorizationSnapshot({
      principalId: 'p-other',
      tenantId: TENANT,
      grants: [
        {
          capability: OPERATION.capability,
          tenantId: TENANT,
          scope: 'SCHOOL',
          organizationId: LEAF_2,
        },
      ],
      publishedOperations: [OPERATION.operationId],
      takenAt: NOW,
    });
    const verdict = authorityFromSnapshot(snapshot, OPERATION, NOW, {
      tlsValid: true,
      rlsWouldPass: true,
      signedUrlValid: true,
      authenticatedUser: true,
    });
    expect(verdict.allowed).toBe(false);
    expect(verdict.denial).toBe('NO_LIVE_GRANT');
    expect(JSON.stringify(verdict)).not.toContain(RECORD);
  });

  it('BP-BLUEPRINT-0419-AC-001 Local biometric unlock with an expired server elevation still denies the elevated operation', () => {
    const snapshot = createAuthorizationSnapshot({
      principalId: 'p',
      sessionId: 'session-A',
      tenantId: TENANT,
      grants: [
        {
          capability: OPERATION.capability,
          tenantId: TENANT,
          scope: 'SCHOOL',
          organizationId: LEAF_1,
        },
      ],
      publishedOperations: [OPERATION.operationId],
      elevation: {
        sessionId: 'session-A',
        method: 'PROVIDER_PASSWORD',
        issuedAt: at(-30),
        expiresAt: at(-1),
      },
      takenAt: NOW,
    });
    const verdict = authorityFromSnapshot(
      snapshot,
      { ...OPERATION, requiresElevation: true },
      NOW,
      { localPresence: 'SUCCESS' },
    );
    expect(verdict.denial).toBe('REAUTH_REQUIRED');
    expect(localPresenceGrantsNothing('SUCCESS').serverMfa).toBe(false);
    const error = reauthRequiredException();
    expect(error.getStatus()).toBe(HttpStatus.FORBIDDEN);
    expect(error.getResponse()).toMatchObject({
      code: ErrorCode.AUTH_REAUTH_REQUIRED,
      details: { stepUp: 'REAUTH_REQUIRED' },
    });
  });

  it('BP-BLUEPRINT-0420-AC-001 Cached admin rank does not survive revocation of the exact leaf or resource grant', () => {
    const live = (revoked: boolean) =>
      createAuthorizationSnapshot({
        principalId: 'admin',
        tenantId: TENANT,
        grants: [
          {
            capability: OPERATION.capability,
            tenantId: TENANT,
            scope: 'SCHOOL',
            organizationId: LEAF_1,
            revoked,
          },
          {
            capability: OPERATION.capability,
            tenantId: TENANT,
            scope: 'SCHOOL',
            organizationId: LEAF_2,
          },
        ],
        publishedOperations: [OPERATION.operationId],
        takenAt: NOW,
      });
    const cached = {
      roleRank: 1,
      cachedRoles: ['school_admin'],
      navigationVisible: true,
    };
    expect(
      authorityFromSnapshot(live(false), OPERATION, NOW, cached).allowed,
    ).toBe(true);
    expect(
      authorityFromSnapshot(live(true), OPERATION, NOW, cached),
    ).toMatchObject({
      allowed: false,
      denial: 'NO_LIVE_GRANT',
    });
  });

  it('BP-BLUEPRINT-0421-AC-001 Expired support elevation and an unauthenticated provider callback each fail their own contract', () => {
    const expired = thrownBy(() =>
      assertSupportElevationNotExpired(
        { started_at: at(-61), expires_at: at(-1) },
        NOW,
      ),
    );
    expect(expired.getStatus()).toBe(HttpStatus.FORBIDDEN);
    expect(expired.getResponse()).toMatchObject({
      code: ErrorCode.AUTH_SUPPORT_ELEVATION_EXPIRED,
    });
    const noExpiry = thrownBy(() =>
      assertSupportElevationNotExpired(
        { started_at: NOW, expires_at: null },
        NOW,
      ),
    );
    expect(noExpiry.getResponse()).toMatchObject({
      code: ErrorCode.AUTH_SUPPORT_ELEVATION_EXPIRED,
    });
    expect(computeSupportElevationExpiry(NOW, {}).getTime()).toBe(
      at(60).getTime(),
    );
    const callback = callbackContractSatisfied(
      {
        operationId: 'auth.hook.login_attempt',
        rawAuthenticationVerified: false,
        inputValid: true,
        correlationKey: 'c',
        correlatedTenantId: TENANT,
        idempotencyKey: 'i',
        sentAt: NOW,
      },
      {
        provider: 'identity-provider',
        operationId: 'auth.hook.login_attempt',
        publishedOperations: ['auth.hook.login_attempt'],
        maxClockSkewMs: 300_000,
      },
      NOW,
    );
    expect(callback.rejection).toBe('CALLBACK_UNAUTHENTICATED');
    expect(callback.publicFallback).toBe(false);
  });

  it('BP-NATIVE-SECURITY-AC-001 Local presence, transport trust, device risk and distribution metadata manufacture no server authority', () => {
    for (const result of [
      'UNAVAILABLE',
      'FAILED',
      'CANCELLED',
      'LOCKED_OUT',
      'FACTOR_CHANGED',
    ] as const) {
      expect(localPresenceGrantsNothing(result)).toMatchObject({
        serverAuthority: false,
        telemetryPermission: false,
        fallback: 'PROVIDER_BACKED_REAUTH',
      });
    }
    for (const rooted of [true, false]) {
      for (const certificateChainValid of [true, false]) {
        expect(
          nativeSignalAuthority({
            rooted,
            certificateChainValid,
            wrongSigningOrChannel: true,
            updateRolledBack: true,
            firstInstallOffline: true,
            localUnsyncedData: true,
          }),
        ).toMatchObject({
          serverAuthority: false,
          telemetryPermission: false,
          availability: false,
          replayLocalDataAsAuthority: false,
        });
      }
    }
  });
});

describe('Feature 82 user stories', () => {
  it('US-82.1 a document status never enables a journey; inventory, evidence and decision do', () => {
    const blocked = securityLifecycleState({
      requirementId: 'BP-BLUEPRINT-0417-001',
      journeyId: 'J-CLINIC-VISIT',
      documentStatus: 'APPROVED',
      inventory: null,
    });
    expect(blocked.state).toBe('UNINVENTORIED');
    const enabled = securityLifecycleState({
      requirementId: 'BP-BLUEPRINT-0417-001',
      journeyId: 'J-CLINIC-VISIT',
      inventory: healthInventory(),
      journeyEvidenceRef: 'evidence',
      acceptedDecisionRef: 'decision',
    });
    expect(enabled.state).toBe('ENABLED');
  });

  it('US-82.2 every catalogued boundary names its own check and denial contract', () => {
    expect(Array.from(TRUST_BOUNDARIES).length).toBeGreaterThan(0);
    for (const boundary of TRUST_BOUNDARIES) {
      expect(boundary.enforcingCheck.length).toBeGreaterThan(0);
      expect(boundary.denialContract.length).toBeGreaterThan(0);
      expect(boundary.testAnchor.length).toBeGreaterThan(0);
    }
  });

  it('US-82.3 a local biometric never satisfies the server step-up', () => {
    const presence = localPresenceGrantsNothing('SUCCESS');
    expect(presence.serverMfa || presence.serverElevation).toBe(false);
    expect(reauthRequiredException().getStatus()).toBe(HttpStatus.FORBIDDEN);
  });

  it('US-82.4 the next snapshot after revocation denies even with a cached rank', () => {
    const after = createAuthorizationSnapshot({
      principalId: 'admin',
      tenantId: TENANT,
      grants: [],
      publishedOperations: [OPERATION.operationId],
      takenAt: NOW,
    });
    expect(
      authorityFromSnapshot(after, OPERATION, NOW, {
        roleRank: 0,
        cachedRoles: ['admin'],
      }).allowed,
    ).toBe(false);
  });

  it('US-82.5 a support elevation without an expiry is refused as expired', () => {
    expect(() =>
      assertSupportElevationNotExpired({ expires_at: null }, NOW),
    ).toThrow('Support elevation has expired');
  });

  it('US-82.6 no native signal combination yields server authority or telemetry', () => {
    const c = nativeSignalAuthority({
      rooted: false,
      jailbroken: false,
      emulator: false,
      certificateChainValid: true,
      storeMetadataPresent: true,
    });
    expect(c.serverAuthority || c.telemetryPermission || c.availability).toBe(
      false,
    );
  });
});
