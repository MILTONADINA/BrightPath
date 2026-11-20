import { ExecutionContext } from '@nestjs/common';
import { AUTH_HOOK_SECRET_ENV } from './auth-hook-secret.guard';
import { evaluateAuthHookCallback } from './auth-hook-callback-contract.helper';
import {
  assertSupportElevationNotExpired,
  computeSupportElevationExpiry,
} from './security-principal-threat.helper';
import {
  buildRequestAuthorizationSnapshot,
  snapshotVerdict,
} from './authorization-snapshot.helper';
import { ErrorCode } from '../common/errors/error-codes';
import {
  BASELINE_THREAT_CLASSES,
  IDENTITY_CHECK_MATRIX,
  NATIVE_TARGET_ARTIFACT_MATRIX,
  SHARED_DEVICE_SENSITIVE_THREATS,
  TRUST_BOUNDARIES,
  authorityFromSnapshot,
  createAuthorizationSnapshot,
  elevationValid,
  evaluateJourneyAdmission,
  evaluateMissingInventory,
  fallbackContractGaps,
  identityMatrixGaps,
  localPresenceGrantsNothing,
  nativeSignalAuthority,
  securityLifecycleState,
  type JourneyThreatInventory,
  type OperationRequest,
} from '../common/graph-security-principal-threat-policy-helper';

const NOW = new Date('2026-11-10T12:00:00.000Z');
const T = '11111111-1111-4111-8111-111111111111';
const S1 = 'aaaaaaa1-0000-4000-8000-000000000001';
const S2 = 'aaaaaaa2-0000-4000-8000-000000000002';

const inventory = (
  o: Partial<JourneyThreatInventory> = {},
): JourneyThreatInventory => ({
  journeyId: 'J-HEALTH',
  version: 1,
  assets: ['IDENTITY', 'HEALTH_RECORD'],
  actors: ['school_nurse'],
  subjects: [{ kind: 'student', minor: true }],
  deviceContexts: ['SHARED_DEVICE'],
  threats: [...BASELINE_THREAT_CLASSES, ...SHARED_DEVICE_SENSITIVE_THREATS],
  boundariesCrossed: ['CLIENT_TO_NESTJS'],
  capabilityOwner: 'health.visit.record',
  reviewReceipt: 'receipt-1',
  ...o,
});

const OP: OperationRequest = {
  operationId: 'health.visit.record',
  capability: 'health.visit.record',
  tenantId: T,
  organizationId: S1,
  resourceId: null,
  requiresElevation: true,
};
const snap = (extra: Record<string, unknown> = {}) =>
  createAuthorizationSnapshot({
    principalId: 'p',
    sessionId: 'A',
    tenantId: T,
    grants: [
      {
        capability: OP.capability,
        tenantId: T,
        scope: 'SCHOOL',
        organizationId: S1,
      },
    ],
    publishedOperations: [OP.operationId],
    takenAt: NOW,
    ...extra,
  });

describe('feature 82 requirement-and-row proofs', () => {
  it('BP-BLUEPRINT-0416-001 FR-001 an approved document status with no evidence or decision never enables the journey', () => {
    const v = securityLifecycleState({
      requirementId: 'R',
      journeyId: 'J',
      documentStatus: 'APPROVED',
      inventory: inventory(),
    });
    expect(v).toMatchObject({
      capabilityCreated: false,
      releaseReady: false,
      state: 'REVIEWED',
    });
    expect(v.missing).toEqual(['journey_evidence', 'accepted_decision']);
    const on = securityLifecycleState({
      requirementId: 'R',
      journeyId: 'J',
      documentStatus: 'DRAFT',
      inventory: inventory(),
      journeyEvidenceRef: 'ev',
      acceptedDecisionRef: 'dec',
    });
    expect(on.state).toBe('ENABLED');
  });

  it('BP-BLUEPRINT-0417-001 FR-002 a health journey on a shared device is refused until custody and disclosure threats are inventoried', () => {
    const v = evaluateJourneyAdmission(
      inventory({ threats: [...BASELINE_THREAT_CLASSES] }),
    );
    expect(v.admitted).toBe(false);
    expect(v.missingThreats).toEqual([
      'SHARED_DEVICE_CUSTODY',
      'SENSITIVE_DISCLOSURE',
    ]);
    expect(evaluateJourneyAdmission(inventory()).admitted).toBe(true);
  });

  it('BP-BLUEPRINT-0417-001 FR-003 an absent inventory or capability owner fails closed before admission', () => {
    const absent = evaluateMissingInventory({
      journeyId: 'J',
      assets: ['HEALTH_RECORD'],
      deviceContexts: ['SHARED_DEVICE'],
    } as never);
    expect(absent.admitted).toBe(false);
    expect(absent.missingThreats).toEqual(
      expect.arrayContaining(['SHARED_DEVICE_CUSTODY', 'SENSITIVE_DISCLOSURE']),
    );
    expect(
      evaluateJourneyAdmission(inventory({ capabilityOwner: ' ' })).refusals,
    ).toContain('NO_CAPABILITY_OWNER');
  });

  it('BP-BLUEPRINT-0418-001 FR-004 every boundary has its own check and TLS/RLS/signed URL never authorize a wrong school', () => {
    for (const b of TRUST_BOUNDARIES) {
      expect(b.enforcingCheck.length).toBeGreaterThan(0);
      expect(b.denialContract.length).toBeGreaterThan(0);
    }
    expect(
      evaluateJourneyAdmission(
        inventory({ boundariesCrossed: ['TLS_TERMINATOR'] }),
      ).refusals,
    ).toContain('UNKNOWN_BOUNDARY');
    const v = authorityFromSnapshot(
      snap(),
      { ...OP, requiresElevation: false, organizationId: S2 },
      NOW,
      {
        tlsValid: true,
        rlsWouldPass: true,
        signedUrlValid: true,
        authenticatedUser: true,
      },
    );
    expect(v).toMatchObject({ allowed: false, denial: 'NO_LIVE_GRANT' });
  });

  it('BP-BLUEPRINT-0418-001 FR-005 the BFF boundary is catalogued and a client-supplied tenant is not authority', () => {
    expect(TRUST_BOUNDARIES.map((b) => b.name)).toContain('CLIENT_TO_NESTJS');
    const s = buildRequestAuthorizationSnapshot({
      principalId: 'p',
      sessionId: 'A',
      tenantId: T,
      authorizedRoleRows: [{ role: 'admin', organization_id: S1 }],
      requiredRoles: ['admin'] as never,
      tenantClaim: {
        key: 'tenant_id',
        source: 'body',
        value: '22222222-2222-4222-8222-222222222222',
      },
      declaredCrossTenantTarget: false,
      namedOrganizationIds: [S1],
      now: NOW,
    });
    expect(s.authority.tenantId).toBe(T);
    expect(s.target.tenantClaimKey).toBe('tenant_id');
  });

  it('BP-BLUEPRINT-0419-001 FR-006 the identity matrix names every uncovered check including local biometric is not MFA', () => {
    expect(identityMatrixGaps({})).toEqual([...IDENTITY_CHECK_MATRIX]);
    expect(identityMatrixGaps({ ISSUER: 'x' })).not.toContain('ISSUER');
    expect(IDENTITY_CHECK_MATRIX).toContain('LOCAL_BIOMETRIC_IS_NOT_MFA');
    const lp = localPresenceGrantsNothing('SUCCESS');
    expect(lp.serverMfa).toBe(false);
    expect(lp.serverElevation).toBe(false);
  });

  it('BP-BLUEPRINT-0419-001 FR-007 an elevation of session A is not valid for session B and an expired one denies with REAUTH_REQUIRED after a local unlock', () => {
    const e = {
      sessionId: 'A',
      method: 'TOTP' as const,
      issuedAt: new Date(NOW.getTime() - 60_000),
      expiresAt: new Date(NOW.getTime() + 60_000),
    };
    expect(elevationValid(e, NOW, 'A').valid).toBe(true);
    expect(elevationValid(e, NOW, 'B').valid).toBe(false);
    localPresenceGrantsNothing('SUCCESS');
    const expired = snap({
      elevation: { ...e, expiresAt: new Date(NOW.getTime() - 1) },
    });
    expect(authorityFromSnapshot(expired, OP, NOW)).toMatchObject({
      allowed: false,
      denial: 'REAUTH_REQUIRED',
    });
    const fresh = snap({ elevation: e });
    expect(authorityFromSnapshot(fresh, OP, NOW).allowed).toBe(true);
  });

  it('BP-BLUEPRINT-0420-001 FR-008 authority comes from the live grant, publication and entitlement, never a cached rank or client id', () => {
    const op = { ...OP, requiresElevation: false };
    expect(
      authorityFromSnapshot(snap({ publishedOperations: [] }), op, NOW).denial,
    ).toBe('OPERATION_NOT_PUBLISHED');
    expect(
      authorityFromSnapshot(snap(), { ...op, entitlement: 'mod' }, NOW).denial,
    ).toBe('NOT_ENTITLED');
    expect(
      authorityFromSnapshot(
        snap(),
        { ...op, tenantId: '22222222-2222-4222-8222-222222222222' },
        NOW,
      ).allowed,
    ).toBe(false);
    const route = buildRequestAuthorizationSnapshot({
      principalId: 'p',
      sessionId: 'A',
      tenantId: T,
      authorizedRoleRows: [{ role: 'admin', organization_id: S1 }],
      requiredRoles: ['admin'] as never,
      tenantClaim: undefined,
      declaredCrossTenantTarget: false,
      namedOrganizationIds: [S2],
      now: NOW,
    });
    expect(snapshotVerdict(route, S1, NOW).allowed).toBe(true);
    expect(snapshotVerdict(route, S2, NOW).allowed).toBe(false);
  });

  it('BP-BLUEPRINT-0420-001 FR-009 revoking the exact leaf grant denies the next request despite a cached rank', () => {
    const rows = [{ role: 'admin', organization_id: S1 }];
    const mk = (authorizedRoleRows: typeof rows) =>
      buildRequestAuthorizationSnapshot({
        principalId: 'p',
        sessionId: 'A',
        tenantId: T,
        authorizedRoleRows,
        requiredRoles: ['admin'] as never,
        tenantClaim: undefined,
        declaredCrossTenantTarget: false,
        namedOrganizationIds: [S1],
        now: NOW,
      });
    expect(snapshotVerdict(mk(rows), S1, NOW).allowed).toBe(true);
    expect(snapshotVerdict(mk([]), S1, NOW)).toMatchObject({
      allowed: false,
      denial: 'NO_LIVE_GRANT',
    });
  });

  describe('callback and support elevation', () => {
    const SECRET = 'f82-secret';
    const orig = process.env[AUTH_HOOK_SECRET_ENV];
    const ctx = (headers: Record<string, unknown>, body: unknown) =>
      ({
        switchToHttp: () => ({ getRequest: () => ({ headers, body }) }),
      }) as unknown as ExecutionContext;
    const body = {
      user_id: '7d0f5c1e-4b8a-4f3e-9c2d-1a2b3c4d5e6f',
      success: false,
      ip_address: '203.0.113.7',
    };
    const headers = (auth: string) => ({
      authorization: auth,
      'webhook-id': 'msg_1',
      'webhook-timestamp': String(Math.floor(NOW.getTime() / 1000)),
    });
    beforeEach(() => {
      process.env[AUTH_HOOK_SECRET_ENV] = SECRET;
    });
    afterEach(() => {
      if (orig === undefined) delete process.env[AUTH_HOOK_SECRET_ENV];
      else process.env[AUTH_HOOK_SECRET_ENV] = orig;
    });

    it('BP-BLUEPRINT-0421-001 FR-010 an unauthenticated or unpublished callback fails its own contract and never falls back to public', () => {
      const env = { NODE_ENV: 'test' };
      expect(
        evaluateAuthHookCallback(
          ctx(headers(`Bearer ${SECRET}`), body),
          env,
          NOW,
        ).verdict,
      ).toEqual({ satisfied: true, publicFallback: false });
      const bad = evaluateAuthHookCallback(
        ctx(headers('Bearer nope'), body),
        env,
        NOW,
      ).verdict;
      expect(bad).toMatchObject({
        rejection: 'CALLBACK_UNAUTHENTICATED',
        publicFallback: false,
      });
      const unpublished = evaluateAuthHookCallback(
        ctx(headers(`Bearer ${SECRET}`), body),
        { NODE_ENV: 'production' },
        NOW,
      ).verdict;
      expect(unpublished).toMatchObject({
        rejection: 'CALLBACK_NOT_PUBLISHED',
        publicFallback: false,
      });
      const invalid = evaluateAuthHookCallback(
        ctx(headers(`Bearer ${SECRET}`), { ...body, extra: 1 }),
        env,
        NOW,
      ).verdict;
      expect(invalid.rejection).toBe('CALLBACK_INPUT_INVALID');
    });

    it('BP-BLUEPRINT-0421-001 FR-011 a support elevation with null or past expiry fails with SUPPORT_ELEVATION_EXPIRED and the issued expiry is capped at 60 minutes', () => {
      for (const expires_at of [null, new Date(NOW.getTime() - 1), NOW]) {
        let code: unknown;
        try {
          assertSupportElevationNotExpired({ expires_at }, NOW);
        } catch (e) {
          code = (
            e as { getResponse?: () => { code?: string } }
          ).getResponse?.()?.code;
        }
        expect(code).toBe(ErrorCode.AUTH_SUPPORT_ELEVATION_EXPIRED);
      }
      expect(() =>
        assertSupportElevationNotExpired(
          { expires_at: new Date(NOW.getTime() + 1000) },
          NOW,
        ),
      ).not.toThrow();
      expect(
        computeSupportElevationExpiry(NOW, {}).getTime() - NOW.getTime(),
      ).toBe(60 * 60_000);
      expect(
        computeSupportElevationExpiry(NOW, {
          SUPPORT_ELEVATION_MAX_MINUTES: '999',
        }).getTime() - NOW.getTime(),
      ).toBe(60 * 60_000);
      expect(
        computeSupportElevationExpiry(NOW, {
          SUPPORT_ELEVATION_MAX_MINUTES: '15',
        }).getTime() - NOW.getTime(),
      ).toBe(15 * 60_000);
    });
  });

  it('BP-NATIVE-LOCAL-AUTH-001 FR-012 every non-success local presence result falls to provider reauth and none grants server authority', () => {
    for (const r of [
      'CANCELLED',
      'FAILED',
      'LOCKED_OUT',
      'UNAVAILABLE',
      'UNENROLLED',
      'FACTOR_CHANGED',
      undefined,
      null,
    ] as const) {
      const c = localPresenceGrantsNothing(r);
      expect(c.unlockSealedLocalMaterial).toBe(false);
      expect(c.fallback).toBe('PROVIDER_BACKED_REAUTH');
      expect(c).toMatchObject({
        serverMfa: false,
        serverElevation: false,
        providerAuthentication: false,
        liveAuthorization: false,
      });
    }
    expect(
      localPresenceGrantsNothing('FACTOR_CHANGED').sealedMaterialUsable,
    ).toBe(false);
    expect(
      localPresenceGrantsNothing('SUCCESS').unlockSealedLocalMaterial,
    ).toBe(true);
  });

  it('BP-NATIVE-LOCAL-AUTH-001 FR-013 root signals are risk inputs only and the fallback contract names every clause', () => {
    const c = nativeSignalAuthority({ rooted: true, emulator: true });
    expect(c).toMatchObject({
      automaticDenial: false,
      analyticsEvent: false,
      riskInputs: ['rooted', 'emulator'],
    });
    expect(fallbackContractGaps({})).toEqual(
      expect.arrayContaining([
        'assurance',
        'onlineBoundary',
        'rateLimit',
        'safeguarding',
        'accessibility',
      ]),
    );
    expect(
      fallbackContractGaps({
        path: 'p',
        assurance: 'a',
        onlineBoundary: 'ONLINE_ONLY',
        rateLimit: 'r',
        safeguarding: 's',
        accessibility: 'x',
      }),
    ).toEqual([]);
  });

  it('BP-NATIVE-LOCAL-AUTH-001 FR-014 no certificate, device-risk or distribution signal manufactures authority, telemetry or availability', () => {
    expect(NATIVE_TARGET_ARTIFACT_MATRIX).toEqual(
      expect.arrayContaining([
        'BIOMETRIC_FACTOR_CHANGED',
        'ROOT_FALSE_POSITIVE',
        'WRONG_SIGNING_CHANNEL_OR_STORE_LINK',
        'UPDATE_ROLLBACK',
        'EMERGENCY_RECOVERY',
      ]),
    );
    const c = nativeSignalAuthority({
      certificateChainValid: true,
      storeMetadataPresent: true,
      jailbroken: true,
      wrongSigningOrChannel: true,
      localUnsyncedData: true,
    });
    expect(c).toMatchObject({
      serverAuthority: false,
      telemetryPermission: false,
      availability: false,
      replayLocalDataAsAuthority: false,
    });
    expect(
      nativeSignalAuthority({ certificateChainValid: false }).transportUsable,
    ).toBe(false);
  });

  it('BP-BLUEPRINT-0416-001 US-82.1 a draft heading marked approved with no journey evidence names the absent evidence and a shared-device health journey without inventory is refused', () => {
    const v = securityLifecycleState({
      requirementId: 'R',
      journeyId: 'J',
      documentStatus: 'APPROVED',
    });
    expect(v).toMatchObject({
      state: 'UNINVENTORIED',
      capabilityCreated: false,
      releaseReady: false,
      documentStatusConsidered: false,
    });
    expect(v.missing).toEqual(
      expect.arrayContaining([
        'journey_threat_inventory',
        'journey_evidence',
        'accepted_decision',
      ]),
    );
    expect(evaluateJourneyAdmission(inventory({ threats: [] })).admitted).toBe(
      false,
    );
  });
});
