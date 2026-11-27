import { SessionCustodyReadinessService } from './session-custody-readiness.service';
import { SecurityProfileVersionService } from './security-profile-version.service';

const NOW = new Date('2026-11-10T00:00:00Z');
const ENV = {
  SECURITY_PROFILE_ID: 'FIRST_SCHOOL_PORTAL_V1',
  SECURITY_PROFILE_VERSION: '1',
  BFF_IDLE_TIMEOUT_SECONDS: '3600',
};
const PROFILE = {
  profileId: 'FIRST_SCHOOL_PORTAL_V1',
  version: 1,
  evidenceMaxAgeSeconds: 3600,
  parameters: {
    entries: { 'bff.session.idle_seconds': { min: 60, max: 3600 } },
    required_provider_features: [],
  },
};

function build(profile: unknown = PROFILE, latest: unknown = null) {
  const profiles = { loadBound: jest.fn().mockResolvedValue(profile) };
  const receipts = { latest: jest.fn().mockResolvedValue(latest) };
  return {
    svc: new SessionCustodyReadinessService(
      profiles as never,
      receipts as never,
    ),
    profiles,
  };
}

describe('BPA-SESSION-CUSTODY readiness custody block (FR-005, API Requirements)', () => {
  it('reports accepted=false, the matched version and zero unbound constants', async () => {
    const { svc } = build();
    await expect(svc.getCustodyBlock(ENV, NOW)).resolves.toEqual({
      accepted: false,
      evaluated: true,
      profileVersion: 1,
      unboundConstants: 0,
      outOfSet: 0,
      unconfigured: 0,
      unsupportedFeatures: 0,
      activationAllowed: true,
    });
  });

  it('counts runtime drift (an unbound env parameter) and refuses activation, never echoing a value', async () => {
    const { svc } = build();
    const block = await svc.getCustodyBlock(
      { ...ENV, BFF_PROVIDER_TIMEOUT_MS: '99999' },
      NOW,
    );
    expect(block).toMatchObject({
      unboundConstants: 1,
      activationAllowed: false,
    });
    expect(JSON.stringify(block)).not.toContain('99999');
  });

  it('without a binding reports "not evaluated" and does not query', async () => {
    const { svc, profiles } = build();
    await expect(svc.getCustodyBlock({}, NOW)).resolves.toMatchObject({
      evaluated: false,
      activationAllowed: false,
    });
    expect(profiles.loadBound).not.toHaveBeenCalled();
  });

  it('an unknown profile version is not evaluated and refuses activation', async () => {
    const { svc } = build(null);
    await expect(svc.getCustodyBlock(ENV, NOW)).resolves.toMatchObject({
      evaluated: false,
      activationAllowed: false,
    });
  });

  it('a stale comparison receipt refuses activation', async () => {
    const { svc } = build(PROFILE, {
      created_at: new Date(NOW.getTime() - 7200_000),
    });
    await expect(svc.getCustodyBlock(ENV, NOW)).resolves.toMatchObject({
      activationAllowed: false,
    });
  });

  it('an unavailable evidence store fails closed without throwing', async () => {
    const profiles = {
      loadBound: jest.fn().mockRejectedValue(new Error('db down')),
    };
    const svc = new SessionCustodyReadinessService(
      profiles as never,
      { latest: jest.fn() } as never,
    );
    await expect(svc.getCustodyBlock(ENV, NOW)).resolves.toMatchObject({
      evaluated: false,
      activationAllowed: false,
    });
  });

  it('the binding requires both a profile id and a positive integer version', () => {
    expect(SecurityProfileVersionService.bindingFromEnv(ENV)).toEqual({
      profileId: 'FIRST_SCHOOL_PORTAL_V1',
      version: 1,
    });
    expect(
      SecurityProfileVersionService.bindingFromEnv({
        SECURITY_PROFILE_ID: 'x',
      }),
    ).toBeNull();
    expect(
      SecurityProfileVersionService.bindingFromEnv({
        SECURITY_PROFILE_ID: 'x',
        SECURITY_PROFILE_VERSION: '0',
      }),
    ).toBeNull();
    expect(
      SecurityProfileVersionService.bindingFromEnv({
        SECURITY_PROFILE_ID: 'a b',
        SECURITY_PROFILE_VERSION: '1',
      }),
    ).toBeNull();
  });
});

describe('BPA-SESSION-CUSTODY FR-004 security profile version loading', () => {
  const row = {
    profile_id: 'FIRST_SCHOOL_PORTAL_V1',
    version: 2,
    parameters: PROFILE.parameters,
    evidence_max_age_seconds: 600,
  };
  const prisma = (r: unknown) => ({
    security_profile_versions: { findUnique: jest.fn().mockResolvedValue(r) },
  });

  it('loads the exact bound (profile_id, version) row', async () => {
    const p = prisma(row);
    const v = await new SecurityProfileVersionService(p as never).loadBound({
      profileId: 'FIRST_SCHOOL_PORTAL_V1',
      version: 2,
    });
    expect(p.security_profile_versions.findUnique).toHaveBeenCalledWith({
      where: {
        profile_id_version: {
          profile_id: 'FIRST_SCHOOL_PORTAL_V1',
          version: 2,
        },
      },
    });
    expect(v).toMatchObject({ version: 2, evidenceMaxAgeSeconds: 600 });
  });

  it('a missing row or a row failing the closed schema is null', async () => {
    const svc = new SecurityProfileVersionService(prisma(null) as never);
    await expect(
      svc.loadBound({ profileId: 'x', version: 1 }),
    ).resolves.toBeNull();
    const bad = new SecurityProfileVersionService(
      prisma({
        ...row,
        parameters: {
          entries: { unknown: { allowed: [1] } },
          required_provider_features: [],
        },
      }) as never,
    );
    await expect(
      bad.loadBound({ profileId: 'x', version: 1 }),
    ).resolves.toBeNull();
  });
});
