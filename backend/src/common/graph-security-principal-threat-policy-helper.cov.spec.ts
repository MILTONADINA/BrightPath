import {
  authorityFromSnapshot,
  createAuthorizationSnapshot,
  securityLifecycleState,
  supportElevationValid,
  type JourneyThreatInventory,
} from './graph-security-principal-threat-policy-helper';

describe('support elevation window', () => {
  it('refuses an expiry that is not after the start', () => {
    const at = new Date('2026-01-01T00:00:00Z');
    expect(
      supportElevationValid(
        { operatorId: 'op-1', reason: 'drill', startedAt: at, expiresAt: at },
        new Date('2026-01-01T00:01:00Z'),
      ),
    ).toMatchObject({
      valid: false,
      denial: 'SUPPORT_ELEVATION_EXPIRY_MISSING',
    });
  });
});

describe('support elevation already ended', () => {
  it('refuses an elevation that was ended before it expired', () => {
    const startedAt = new Date('2026-01-01T00:00:00Z');
    expect(
      supportElevationValid(
        {
          operatorId: 'op-1',
          reason: 'drill',
          startedAt,
          expiresAt: new Date('2026-01-01T00:10:00Z'),
          endedAt: new Date('2026-01-01T00:05:00Z'),
        },
        new Date('2026-01-01T00:06:00Z'),
      ),
    ).toMatchObject({ valid: false, denial: 'SUPPORT_ELEVATION_ENDED' });
  });
});

describe('incomplete journey inventory lifecycle', () => {
  it('stays inventoried and names what the inventory lacks', () => {
    const inventory: JourneyThreatInventory = {
      journeyId: 'j-1',
      version: 1,
      assets: [],
      actors: [],
      subjects: [],
      deviceContexts: [],
      threats: [],
      boundariesCrossed: [],
    };
    const verdict = securityLifecycleState({
      requirementId: 'req-1',
      journeyId: 'j-1',
      inventory,
    });
    expect(verdict.state).toBe('INVENTORIED');
    expect(verdict.missing).toEqual(
      expect.arrayContaining([
        'assets',
        'actors',
        'journey_evidence',
        'accepted_decision',
      ]),
    );
    expect(verdict.capabilityCreated).toBe(false);
  });
});

describe('snapshot grant coverage', () => {
  const NOW = new Date('2026-01-01T00:00:00Z');
  const operation = {
    operationId: 'op.read',
    capability: 'cap.read',
    tenantId: 'tenant-1',
    organizationId: 'school-1',
  };
  const snapshotWith = (
    grants: Parameters<typeof createAuthorizationSnapshot>[0]['grants'],
  ) => ({
    ...createAuthorizationSnapshot({
      principalId: 'user-1',
      tenantId: 'tenant-1',
      grants: [],
      publishedOperations: ['op.read'],
      takenAt: NOW,
    }),
    grants,
  });

  it('allows a tenant-scoped grant for the exact capability and tenant', () => {
    const verdict = authorityFromSnapshot(
      snapshotWith([
        { capability: 'cap.read', tenantId: 'tenant-1', scope: 'TENANT' },
      ]),
      operation,
      NOW,
    );
    expect(verdict).toMatchObject({ allowed: true });
  });

  it('ignores a revoked grant and a grant for another capability', () => {
    for (const grant of [
      {
        capability: 'cap.read',
        tenantId: 'tenant-1',
        scope: 'TENANT' as const,
        revoked: true,
      },
      {
        capability: 'cap.write',
        tenantId: 'tenant-1',
        scope: 'TENANT' as const,
      },
    ]) {
      expect(
        authorityFromSnapshot(snapshotWith([grant]), operation, NOW),
      ).toMatchObject({
        allowed: false,
        denial: 'NO_LIVE_GRANT',
      });
    }
  });
});
