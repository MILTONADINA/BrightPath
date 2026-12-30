import {
  BASELINE_THREAT_CLASSES,
  IDENTITY_CHECK_MATRIX,
  NATIVE_TARGET_ARTIFACT_MATRIX,
  SHARED_DEVICE_SENSITIVE_THREATS,
  TRUST_BOUNDARIES,
  authorityFromSnapshot,
  callbackContractSatisfied,
  createAuthorizationSnapshot,
  elevationValid,
  evaluateJourneyAdmission,
  evaluateMissingInventory,
  fallbackContractGaps,
  identityMatrixGaps,
  localPresenceGrantsNothing,
  nativeSignalAuthority,
  securityLifecycleState,
  supportElevationValid,
  type JourneyThreatInventory,
  type LocalPresenceResult,
  type OperationRequest,
  type ProviderCallbackContract,
} from './graph-security-principal-threat-policy-helper';

const NOW = new Date('2026-11-10T12:00:00.000Z');
const minutes = (n: number) => new Date(NOW.getTime() + n * 60_000);
const TENANT_A = '11111111-1111-4111-8111-111111111111';
const TENANT_B = '22222222-2222-4222-8222-222222222222';
const SCHOOL_A1 = 'aaaaaaa1-0000-4000-8000-000000000001';
const SCHOOL_A2 = 'aaaaaaa2-0000-4000-8000-000000000002';
const RESOURCE = 'rrrrrrrr-0000-4000-8000-000000000001'.replace(/r/g, 'c');

function completeInventory(
  overrides: Partial<JourneyThreatInventory> = {},
): JourneyThreatInventory {
  return {
    journeyId: 'J-HEALTH-VISIT',
    version: 1,
    assets: ['IDENTITY', 'HEALTH_RECORD'],
    actors: ['school_nurse'],
    subjects: [{ kind: 'student', minor: true }],
    deviceContexts: ['SHARED_DEVICE'],
    threats: [...BASELINE_THREAT_CLASSES, ...SHARED_DEVICE_SENSITIVE_THREATS],
    boundariesCrossed: ['CLIENT_TO_NESTJS', 'NESTJS_TO_DATA_PLANE'],
    capabilityOwner: 'health.visit.record',
    reviewReceipt: 'review-receipt-1',
    ...overrides,
  };
}

const OP: OperationRequest = {
  operationId: 'health.visit.record',
  capability: 'health.visit.record',
  tenantId: TENANT_A,
  organizationId: SCHOOL_A1,
  resourceId: RESOURCE,
  requiresElevation: false,
};

function snapshot(overrides: Record<string, unknown> = {}) {
  return createAuthorizationSnapshot({
    principalId: 'principal-1',
    sessionId: 'session-A',
    tenantId: TENANT_A,
    grants: [
      {
        capability: OP.capability,
        tenantId: TENANT_A,
        scope: 'RESOURCE',
        organizationId: SCHOOL_A1,
        resourceId: RESOURCE,
      },
    ],
    publishedOperations: [OP.operationId],
    takenAt: NOW,
    ...overrides,
  });
}

const CALLBACK: ProviderCallbackContract = {
  provider: 'identity-provider',
  operationId: 'auth.hook.login_attempt',
  publishedOperations: ['auth.hook.login_attempt'],
  maxClockSkewMs: 300_000,
};

describe('BPB-SECURITY-PRINCIPAL-THREAT policy', () => {
  it('BP-BLUEPRINT-0416-AC-001 Approved security draft heading without journey evidence confers nothing', () => {
    const verdict = securityLifecycleState({
      requirementId: 'BP-BLUEPRINT-0416-001',
      journeyId: 'J-1',
      documentStatus: 'APPROVED',
      inventory: null,
    });
    expect(verdict.capabilityCreated).toBe(false);
    expect(verdict.releaseReady).toBe(false);
    expect(verdict.documentStatusConsidered).toBe(false);
    expect(verdict.missing).toEqual(
      expect.arrayContaining([
        'journey_threat_inventory',
        'journey_evidence',
        'accepted_decision',
      ]),
    );
    const evidenced = securityLifecycleState({
      requirementId: 'BP-BLUEPRINT-0416-001',
      journeyId: 'J-1',
      documentStatus: 'DRAFT',
      inventory: completeInventory(),
      journeyEvidenceRef: 'evidence-digest',
      acceptedDecisionRef: 'decision-receipt',
    });
    expect(evidenced.state).toBe('ENABLED');
    expect(evidenced.capabilityCreated).toBe(true);
  });

  it('BP-BLUEPRINT-0417-AC-001 Health-data journey on a shared device without an inventory is caught before admission', () => {
    const absent = evaluateMissingInventory('J-HEALTH-VISIT');
    expect(absent.admitted).toBe(false);
    expect(absent.refusals).toContain('NO_CAPABILITY_OWNER');
    const partial = evaluateJourneyAdmission(
      completeInventory({ threats: [...BASELINE_THREAT_CLASSES] }),
    );
    expect(partial.admitted).toBe(false);
    expect(partial.missingThreats).toEqual([
      'SHARED_DEVICE_CUSTODY',
      'SENSITIVE_DISCLOSURE',
    ]);
    expect(evaluateJourneyAdmission(completeInventory()).admitted).toBe(true);
    expect(
      evaluateJourneyAdmission(completeInventory({ reviewReceipt: null }))
        .refusals,
    ).toEqual(['NO_REVIEW_RECEIPT']);
  });

  it('BP-BLUEPRINT-0418-AC-001 Valid TLS, RLS and signed URL do not authorize the wrong principal or resource', () => {
    const trust = {
      tlsValid: true,
      rlsWouldPass: true,
      signedUrlValid: true,
      authenticatedUser: true,
    };
    const otherSchool = authorityFromSnapshot(
      snapshot(),
      { ...OP, organizationId: SCHOOL_A2 },
      NOW,
      trust,
    );
    expect(otherSchool).toMatchObject({
      allowed: false,
      denial: 'NO_LIVE_GRANT',
    });
    expect(otherSchool.ignoredSignals).toEqual(
      expect.arrayContaining(['tlsValid', 'rlsWouldPass', 'signedUrlValid']),
    );
    expect(
      authorityFromSnapshot(
        snapshot(),
        { ...OP, resourceId: 'other' },
        NOW,
        trust,
      ).allowed,
    ).toBe(false);
    expect(
      authorityFromSnapshot(
        snapshot(),
        { ...OP, tenantId: TENANT_B },
        NOW,
        trust,
      ).denial,
    ).toBe('TENANT_MISMATCH');
    expect(TRUST_BOUNDARIES.map((b) => b.name)).toEqual([
      'CLIENT_TO_NESTJS',
      'NESTJS_TO_DATA_PLANE',
      'NESTJS_TO_PROVIDER',
      'BUILD_TO_ARTIFACT',
      'OPERATOR_TO_PRODUCTION',
      'DEVICE_STORE_TO_NEXT_PRINCIPAL',
    ]);
  });

  it('BP-BLUEPRINT-0419-AC-001 Local biometric unlock with an expired server elevation still denies the elevated operation', () => {
    const expired = snapshot({
      elevation: {
        sessionId: 'session-A',
        method: 'PROVIDER_PASSWORD',
        issuedAt: minutes(-20),
        expiresAt: minutes(-5),
      },
    });
    const verdict = authorityFromSnapshot(
      expired,
      { ...OP, requiresElevation: true },
      NOW,
      { localPresence: 'SUCCESS' },
    );
    expect(verdict).toMatchObject({
      allowed: false,
      denial: 'REAUTH_REQUIRED',
    });
    expect(localPresenceGrantsNothing('SUCCESS')).toMatchObject({
      serverMfa: false,
      serverElevation: false,
      unlockSealedLocalMaterial: true,
    });
    expect(
      elevationValid(
        {
          sessionId: 'session-B',
          method: 'TOTP',
          issuedAt: minutes(-1),
          expiresAt: minutes(5),
        },
        NOW,
        'session-A',
      ),
    ).toMatchObject({
      valid: false,
      code: 'REAUTH_REQUIRED',
      reason: 'SESSION_MISMATCH',
    });
    expect(
      elevationValid(
        {
          sessionId: 'session-A',
          method: 'LOCAL_BIOMETRIC',
          issuedAt: minutes(-1),
          expiresAt: minutes(5),
        },
        NOW,
        'session-A',
      ).reason,
    ).toBe('LOCAL_PRESENCE_IS_NOT_ELEVATION');
  });

  it('BP-BLUEPRINT-0420-AC-001 Cached admin rank does not survive revocation of the exact leaf or resource grant', () => {
    const revoked = createAuthorizationSnapshot({
      principalId: 'principal-1',
      tenantId: TENANT_A,
      grants: [
        {
          capability: OP.capability,
          tenantId: TENANT_A,
          scope: 'SCHOOL',
          organizationId: SCHOOL_A1,
          revoked: true,
        },
        {
          capability: OP.capability,
          tenantId: TENANT_A,
          scope: 'SCHOOL',
          organizationId: SCHOOL_A2,
        },
      ],
      publishedOperations: [OP.operationId],
      takenAt: NOW,
    });
    const verdict = authorityFromSnapshot(revoked, OP, NOW, {
      roleRank: 1,
      cachedRoles: ['school_admin'],
      navigationVisible: true,
    });
    expect(verdict).toMatchObject({ allowed: false, denial: 'NO_LIVE_GRANT' });
    expect(verdict.ignoredSignals).toEqual(
      expect.arrayContaining(['roleRank', 'cachedRoles', 'navigationVisible']),
    );
    expect(Object.isFrozen(revoked)).toBe(true);
    expect(Object.isFrozen(revoked.grants[0])).toBe(true);
  });

  it('BP-BLUEPRINT-0421-AC-001 Expired support elevation and an unauthenticated provider callback each fail their own contract', () => {
    expect(
      supportElevationValid(
        {
          operatorId: 'op',
          reason: 'ticket',
          startedAt: minutes(-61),
          expiresAt: minutes(-1),
        },
        NOW,
      ),
    ).toEqual({
      valid: false,
      denial: 'SUPPORT_ELEVATION_EXPIRED',
      platformWildcard: false,
    });
    expect(
      supportElevationValid(
        { operatorId: 'op', reason: 'ticket', startedAt: NOW, expiresAt: null },
        NOW,
      ).denial,
    ).toBe('SUPPORT_ELEVATION_EXPIRY_MISSING');
    const callback = callbackContractSatisfied(
      {
        operationId: CALLBACK.operationId,
        rawAuthenticationVerified: false,
        inputValid: true,
        correlationKey: 'corr',
        correlatedTenantId: TENANT_A,
        idempotencyKey: 'idem',
        sentAt: NOW,
      },
      CALLBACK,
      NOW,
    );
    expect(callback).toEqual({
      satisfied: false,
      rejection: 'CALLBACK_UNAUTHENTICATED',
      publicFallback: false,
    });
  });

  it('BP-NATIVE-SECURITY-AC-001 Local presence, transport trust, device risk and distribution metadata manufacture no server authority', () => {
    const results: LocalPresenceResult[] = [
      'SUCCESS',
      'CANCELLED',
      'FAILED',
      'LOCKED_OUT',
      'UNAVAILABLE',
      'UNENROLLED',
      'FACTOR_CHANGED',
    ];
    for (const result of results) {
      const c = localPresenceGrantsNothing(result);
      expect(c.serverAuthority).toBe(false);
      expect(c.telemetryPermission).toBe(false);
      if (result !== 'SUCCESS') {
        expect(c.fallback).toBe('PROVIDER_BACKED_REAUTH');
        expect(c.unlockSealedLocalMaterial).toBe(false);
      }
    }
    expect(
      localPresenceGrantsNothing('FACTOR_CHANGED').sealedMaterialUsable,
    ).toBe(false);
    const native = nativeSignalAuthority({
      rooted: true,
      certificateChainValid: false,
      wrongSigningOrChannel: true,
      storeMetadataPresent: true,
      updateRolledBack: true,
      firstInstallOffline: true,
      localUnsyncedData: true,
    });
    expect(native).toMatchObject({
      serverAuthority: false,
      telemetryPermission: false,
      availability: false,
      automaticDenial: false,
      analyticsEvent: false,
      replayLocalDataAsAuthority: false,
      transportUsable: false,
      riskInputs: ['rooted'],
    });
  });
});

describe('Feature 82 rows (policy layer)', () => {
  it('FR-001 lifecycle stays blocked with an inventory but no evidence or decision', () => {
    const v = securityLifecycleState({
      requirementId: 'R',
      journeyId: 'J',
      documentStatus: 'APPROVED',
      inventory: completeInventory(),
    });
    expect(v.state).toBe('REVIEWED');
    expect(v.capabilityCreated).toBe(false);
    expect(v.missing).toEqual(['journey_evidence', 'accepted_decision']);
  });

  it('FR-002 a non-sensitive journey needs only the baseline threat list', () => {
    const v = evaluateJourneyAdmission(
      completeInventory({
        assets: ['IDENTITY'],
        deviceContexts: ['STAFF_DESKTOP'],
        threats: [...BASELINE_THREAT_CLASSES],
      }),
    );
    expect(v.admitted).toBe(true);
  });

  it('FR-003 an operation without a capability owner fails closed', () => {
    const v = evaluateJourneyAdmission(
      completeInventory({ capabilityOwner: '  ' }),
    );
    expect(v.admitted).toBe(false);
    expect(v.refusals).toEqual(['NO_CAPABILITY_OWNER']);
  });

  it('FR-004 an uncatalogued boundary is refused', () => {
    const v = evaluateJourneyAdmission(
      completeInventory({ boundariesCrossed: ['TLS_TERMINATOR'] }),
    );
    expect(v.refusals).toEqual(['UNKNOWN_BOUNDARY']);
    expect(v.missing).toEqual(['TLS_TERMINATOR']);
  });

  it('FR-006 the identity matrix names every uncovered item, including local-biometric-is-not-MFA', () => {
    expect(identityMatrixGaps({})).toEqual([...IDENTITY_CHECK_MATRIX]);
    expect(identityMatrixGaps({ ISSUER: 'a' })).not.toContain('ISSUER');
    expect(IDENTITY_CHECK_MATRIX).toContain('LOCAL_BIOMETRIC_IS_NOT_MFA');
  });

  it('FR-007 an elevation for the exact session within expiry is valid; null expiry is not', () => {
    const base = {
      sessionId: 'S',
      method: 'TOTP' as const,
      issuedAt: minutes(-1),
    };
    expect(
      elevationValid({ ...base, expiresAt: minutes(5) }, NOW, 'S').valid,
    ).toBe(true);
    expect(elevationValid({ ...base, expiresAt: null }, NOW, 'S').reason).toBe(
      'EXPIRED',
    );
    expect(elevationValid(null, NOW, 'S').reason).toBe('NO_ELEVATION');
    expect(
      elevationValid({ ...base, expiresAt: minutes(5) }, NOW, null).reason,
    ).toBe('NO_SESSION');
  });

  it('FR-008 an unpublished operation and a missing entitlement each deny', () => {
    expect(
      authorityFromSnapshot(snapshot({ publishedOperations: [] }), OP, NOW)
        .denial,
    ).toBe('OPERATION_NOT_PUBLISHED');
    expect(
      authorityFromSnapshot(
        snapshot(),
        { ...OP, entitlement: 'health_module' },
        NOW,
      ).denial,
    ).toBe('NOT_ENTITLED');
    expect(authorityFromSnapshot(snapshot(), OP, NOW).allowed).toBe(true);
    expect(
      authorityFromSnapshot(snapshot({ tenantId: null }), OP, NOW).denial,
    ).toBe('NO_TENANT');
  });

  it('FR-008 a SCHOOL grant with a null organization is never a wildcard', () => {
    const s = snapshot({
      grants: [
        {
          capability: OP.capability,
          tenantId: TENANT_A,
          scope: 'SCHOOL',
          organizationId: null,
        },
      ],
    });
    expect(authorityFromSnapshot(s, OP, NOW).denial).toBe('NO_LIVE_GRANT');
  });

  it('FR-009 dropping the revoked grant from the next snapshot denies the next request', () => {
    const before = snapshot();
    expect(authorityFromSnapshot(before, OP, NOW).allowed).toBe(true);
    const after = snapshot({ grants: [] });
    expect(authorityFromSnapshot(after, OP, NOW).denial).toBe('NO_LIVE_GRANT');
  });

  it('FR-010 each callback clause is its own rejection and none falls back to public', () => {
    const ok = {
      operationId: CALLBACK.operationId,
      rawAuthenticationVerified: true,
      inputValid: true,
      correlationKey: 'corr',
      correlatedTenantId: TENANT_A,
      idempotencyKey: 'idem',
      sentAt: NOW,
    };
    expect(callbackContractSatisfied(ok, CALLBACK, NOW).satisfied).toBe(true);
    const cases: Array<[Partial<typeof ok>, string]> = [
      [{ operationId: 'other' }, 'CALLBACK_NOT_PUBLISHED'],
      [{ inputValid: false }, 'CALLBACK_INPUT_INVALID'],
      [
        { correlatedTenantId: null as unknown as string },
        'CALLBACK_CORRELATION_MISSING',
      ],
      [{ idempotencyKey: '' }, 'CALLBACK_IDEMPOTENCY_MISSING'],
      [{ sentAt: minutes(-30) }, 'CALLBACK_STALE'],
    ];
    for (const [patch, rejection] of cases) {
      const v = callbackContractSatisfied({ ...ok, ...patch }, CALLBACK, NOW);
      expect(v.rejection).toBe(rejection);
      expect(v.publicFallback).toBe(false);
    }
    expect(
      callbackContractSatisfied(
        ok,
        { ...CALLBACK, publishedOperations: [] },
        NOW,
      ).rejection,
    ).toBe('CALLBACK_NOT_PUBLISHED');
  });

  it('FR-011 a support elevation longer than the 60-minute ceiling or without reason is refused', () => {
    expect(
      supportElevationValid(
        {
          operatorId: 'o',
          reason: 'r',
          startedAt: NOW,
          expiresAt: minutes(61),
        },
        NOW,
      ).denial,
    ).toBe('SUPPORT_ELEVATION_EXPIRY_TOO_LONG');
    expect(
      supportElevationValid(
        {
          operatorId: 'o',
          reason: 'r',
          startedAt: NOW,
          expiresAt: minutes(31),
        },
        NOW,
        30,
      ).denial,
    ).toBe('SUPPORT_ELEVATION_EXPIRY_TOO_LONG');
    expect(
      supportElevationValid(
        {
          operatorId: 'o',
          reason: ' ',
          startedAt: NOW,
          expiresAt: minutes(10),
        },
        NOW,
      ).denial,
    ).toBe('SUPPORT_ELEVATION_REASON_MISSING');
    expect(
      supportElevationValid(
        {
          operatorId: 'o',
          reason: 'r',
          startedAt: NOW,
          expiresAt: minutes(10),
        },
        NOW,
      ).valid,
    ).toBe(true);
  });

  it('FR-012 unavailable, cancelled or failed local presence never returns success by default', () => {
    expect(
      localPresenceGrantsNothing(undefined).unlockSealedLocalMaterial,
    ).toBe(false);
    expect(localPresenceGrantsNothing(null).fallback).toBe(
      'PROVIDER_BACKED_REAUTH',
    );
  });

  it('FR-013 root/jailbreak/emulator are risk inputs only and the fallback contract names every clause', () => {
    const c = nativeSignalAuthority({ jailbroken: true, emulator: true });
    expect(c.automaticDenial).toBe(false);
    expect(c.analyticsEvent).toBe(false);
    expect(c.riskInputs).toEqual(['jailbroken', 'emulator']);
    expect(fallbackContractGaps({ path: 'provider-reauth' })).toEqual([
      'assurance',
      'onlineBoundary',
      'rateLimit',
      'safeguarding',
      'accessibility',
    ]);
  });

  it('FR-014 the target-artifact matrix lists every biometric and distribution branch', () => {
    expect(NATIVE_TARGET_ARTIFACT_MATRIX).toEqual(
      expect.arrayContaining([
        'BIOMETRIC_FACTOR_CHANGED',
        'ROOT_FALSE_POSITIVE',
        'WRONG_SIGNING_CHANNEL_OR_STORE_LINK',
        'UPDATE_ROLLBACK',
        'EMERGENCY_RECOVERY',
      ]),
    );
    expect(
      nativeSignalAuthority({ certificateChainValid: true }).serverAuthority,
    ).toBe(false);
  });
});
