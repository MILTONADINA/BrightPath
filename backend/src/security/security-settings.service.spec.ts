import { Test, TestingModule } from '@nestjs/testing';
import { SecuritySettingsService } from './security-settings.service';
import { PrismaService } from '../prisma/prisma.service';
import { buildEnforcement } from './security-enforcement';
import { KEY_PURPOSES } from '../common/graph-security-keys-supply-chain-policy-helper';
import { currentArtifactIdentity } from '../release-control/release-control-runtime.helper';

// Pass-through by default (the real identity is 'unknown'); the feature 80
// anchor below substitutes a known running artifact for one call at a time.
jest.mock('../release-control/release-control-runtime.helper', () => {
  const actual = jest.requireActual(
    '../release-control/release-control-runtime.helper',
  );
  return {
    ...actual,
    currentArtifactIdentity: jest.fn(() => actual.currentArtifactIdentity()),
  };
});

describe('SecuritySettingsService', () => {
  let service: SecuritySettingsService;
  let prisma: any;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SecuritySettingsService,
        {
          provide: PrismaService,
          useValue: {
            profiles: { findUnique: jest.fn(), findFirst: jest.fn() },
            tenant_security_settings: { findUnique: jest.fn() },
            tenant_settings: { findUnique: jest.fn() },
            user_sessions: { findFirst: jest.fn(), findMany: jest.fn() },
          },
        },
      ],
    }).compile();

    service = module.get(SecuritySettingsService);
    prisma = module.get(PrismaService);
  });

  afterEach(() => jest.clearAllMocks());

  const withTenant = () =>
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't-1' });
  const tenantWideScope = { tenantWide: true, organizationIds: [] };

  describe('getSettings', () => {
    it('returns defaults for empty userId without DB lookup', async () => {
      const result = await service.getSettings('');
      expect(result.session_timeout_minutes).toBe(60);
      expect(prisma.profiles.findUnique).not.toHaveBeenCalled();
    });

    it('returns defaults when caller has no tenant', async () => {
      prisma.profiles.findUnique.mockResolvedValue(null);
      const result = await service.getSettings('u-1');
      expect(result.ip_whitelist_enabled).toBe(false);
      expect(result.require_mfa).toBe(false);
    });

    it('returns defaults when no settings row exists', async () => {
      withTenant();
      prisma.tenant_security_settings.findUnique.mockResolvedValue(null);
      const result = await service.getSettings('u-1');
      expect(result.password_min_length).toBe(8);
    });

    it('maps a settings row and derives ip_whitelist_enabled', async () => {
      withTenant();
      prisma.tenant_security_settings.findUnique.mockResolvedValue({
        require_mfa: true,
        session_timeout_minutes: 30,
        password_min_length: 12,
        password_require_special: false,
        max_login_attempts: 3,
        lockout_duration_minutes: 20,
        ip_whitelist: ['1.2.3.4'],
      });
      const result = await service.getSettings('u-1');
      expect(result).toEqual({
        require_mfa: true,
        session_timeout_minutes: 30,
        password_min_length: 12,
        password_require_special: false,
        max_login_attempts: 3,
        lockout_duration_minutes: 20,
        ip_whitelist_enabled: true,
        // The API now states which controls are actually enforced, instead of
        // letting the UI infer it from "a value was saved".
        enforcement: buildEnforcement(),
      });
    });

    it('falls back to defaults for null columns and empty whitelist', async () => {
      withTenant();
      prisma.tenant_security_settings.findUnique.mockResolvedValue({
        require_mfa: null,
        session_timeout_minutes: null,
        password_min_length: null,
        password_require_special: null,
        max_login_attempts: null,
        lockout_duration_minutes: null,
        ip_whitelist: null,
      });
      const result = await service.getSettings('u-1');
      expect(result).toEqual({
        require_mfa: false,
        session_timeout_minutes: 60,
        password_min_length: 8,
        password_require_special: true,
        max_login_attempts: 5,
        lockout_duration_minutes: 15,
        ip_whitelist_enabled: false,
        enforcement: buildEnforcement(),
      });
    });
  });

  describe('getCurrentSession', () => {
    it('returns null for empty userId', async () => {
      expect(await service.getCurrentSession('')).toBeNull();
      expect(prisma.user_sessions.findFirst).not.toHaveBeenCalled();
    });

    it('returns null when no active session', async () => {
      prisma.user_sessions.findFirst.mockResolvedValue(null);
      expect(await service.getCurrentSession('u-1')).toBeNull();
    });

    it('maps an active session to the AuthSession shape', async () => {
      prisma.user_sessions.findFirst.mockResolvedValue({
        id: 's-1',
        user_id: 'u-1',
        tenant_id: 't-1',
        session_token: 'sess-uuid',
        expires_at: new Date('2026-12-31T00:00:00Z'),
        started_at: new Date('2026-01-01T00:00:00Z'),
      });
      const result = await service.getCurrentSession('u-1');
      expect(result).toEqual({
        id: 's-1',
        user_id: 'u-1',
        tenant_id: 't-1',
        // Renamed: the column holds Supabase's session_id (an identifier), not
        // a bearer token — exposing it as access_token invited callers to send
        // a UUID in an Authorization header.
        session_id: 'sess-uuid',
        expires_at: '2026-12-31T00:00:00.000Z',
        created_at: '2026-01-01T00:00:00.000Z',
      });
    });

    it("maps a platform-level null tenant_id to null (never '') and defaults created_at", async () => {
      prisma.user_sessions.findFirst.mockResolvedValue({
        id: 's-2',
        user_id: 'u-1',
        tenant_id: null,
        session_token: 'tok',
        expires_at: new Date('2026-12-31T00:00:00Z'),
        started_at: null,
      });
      const result = await service.getCurrentSession('u-1');
      expect(result?.tenant_id).toBeNull();
      expect(typeof result?.created_at).toBe('string');
    });
  });

  describe('getSessionSettings', () => {
    const DEFAULTS = {
      idle_timeout_minutes: 30,
      absolute_timeout_hours: 24,
      remember_me_days: 30,
      max_concurrent_sessions: 5,
      require_2fa_after_days: 7,
    };

    it('returns defaults for empty userId without DB lookup', async () => {
      const result = await service.getSessionSettings('');
      expect(result).toEqual(DEFAULTS);
      expect(prisma.profiles.findUnique).not.toHaveBeenCalled();
    });

    it('returns defaults when caller has no tenant', async () => {
      prisma.profiles.findUnique.mockResolvedValue(null);
      const result = await service.getSessionSettings('u-1');
      expect(result).toEqual(DEFAULTS);
      expect(prisma.tenant_settings.findUnique).not.toHaveBeenCalled();
    });

    it('returns defaults when no settings row exists', async () => {
      withTenant();
      prisma.tenant_settings.findUnique.mockResolvedValue(null);
      const result = await service.getSessionSettings('u-1');
      expect(result).toEqual(DEFAULTS);
    });

    it('round-trips the values persisted by the PATCH into tenant_settings', async () => {
      withTenant();
      prisma.tenant_settings.findUnique.mockResolvedValue({
        settings: {
          idle_timeout_minutes: 45,
          absolute_timeout_hours: 72,
          remember_me_days: 14,
          max_concurrent_sessions: 3,
          require_2fa_after_days: 30,
        },
      });
      const result = await service.getSessionSettings('u-1');
      expect(prisma.tenant_settings.findUnique).toHaveBeenCalledWith({
        where: {
          tenant_id_setting_category: {
            tenant_id: 't-1',
            setting_category: 'session_settings',
          },
        },
        select: { settings: true },
      });
      expect(result).toEqual({
        idle_timeout_minutes: 45,
        absolute_timeout_hours: 72,
        remember_me_days: 14,
        max_concurrent_sessions: 3,
        require_2fa_after_days: 30,
      });
    });

    it('falls back per-field for absent or non-numeric jsonb values', async () => {
      withTenant();
      prisma.tenant_settings.findUnique.mockResolvedValue({
        settings: {
          idle_timeout_minutes: 90,
          absolute_timeout_hours: 'oops',
          remember_me_days: null,
        },
      });
      const result = await service.getSessionSettings('u-1');
      expect(result).toEqual({
        idle_timeout_minutes: 90,
        absolute_timeout_hours: 24,
        remember_me_days: 30,
        max_concurrent_sessions: 5,
        require_2fa_after_days: 7,
      });
    });
  });

  describe('getSessionDetails', () => {
    it('returns [] when caller has no tenant', async () => {
      const result = await service.getSessionDetails('u-1', '');
      expect(result).toEqual([]);
      expect(prisma.profiles.findFirst).not.toHaveBeenCalled();
    });

    it('returns [] when target is outside the caller tenant', async () => {
      prisma.profiles.findFirst.mockResolvedValue(null);
      const result = await service.getSessionDetails('u-1', 't-1');
      expect(result).toEqual([]);
      expect(prisma.user_sessions.findMany).not.toHaveBeenCalled();
    });

    it('marks only the JWT session-token match current, not the newest row', async () => {
      prisma.profiles.findFirst.mockResolvedValue({
        full_name: 'Jane Doe',
        email: 'jane@x.io',
        organization_id: 'school-a',
        tenants: { name: 'Acme' },
      });
      prisma.user_sessions.findMany.mockResolvedValue([
        {
          id: 's-1',
          user_id: 'u-1',
          session_token: 'newest-other-session',
          ip_address: '1.2.3.4',
          user_agent: 'Mozilla/5.0 (iPhone)',
          started_at: new Date('2026-01-01T00:00:00Z'),
          last_active_at: new Date('2026-01-02T00:00:00Z'),
          expires_at: new Date('2026-12-31T00:00:00Z'),
        },
        {
          id: 's-2',
          user_id: 'u-1',
          session_token: 'jwt-current-session',
          ip_address: null,
          user_agent: null,
          started_at: null,
          last_active_at: null,
          expires_at: new Date('2026-12-31T00:00:00Z'),
        },
      ]);
      const result = await service.getSessionDetails(
        'u-1',
        't-1',
        'jwt-current-session',
        tenantWideScope,
      );
      expect(result).toHaveLength(2);
      expect(prisma.user_sessions.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            user_id: 'u-1',
            tenant_id: 't-1',
            is_active: true,
          },
        }),
      );
      expect(result[0]).toMatchObject({
        id: 's-1',
        ip_address: '1.2.3.4',
        device_type: 'mobile',
        is_current: false,
        user_name: 'Jane Doe',
        user_email: 'jane@x.io',
        tenant_name: 'Acme',
        created_at: '2026-01-01T00:00:00.000Z',
        last_active_at: '2026-01-02T00:00:00.000Z',
      });
      expect(result[1]).toMatchObject({
        id: 's-2',
        ip_address: '',
        user_agent: '',
        device_type: 'unknown',
        is_current: true,
      });
      expect(typeof result[1].created_at).toBe('string');
    });

    it('classifies known devices and leaves unrecognized agents unknown', async () => {
      prisma.profiles.findFirst.mockResolvedValue({
        full_name: null,
        email: null,
        organization_id: 'school-a',
        tenants: null,
      });
      prisma.user_sessions.findMany.mockResolvedValue([
        {
          id: 's-3',
          user_id: 'u-1',
          session_token: 'tablet-session',
          ip_address: '5.6.7.8',
          user_agent: 'Mozilla/5.0 (iPad)',
          started_at: new Date('2026-01-01T00:00:00Z'),
          last_active_at: new Date('2026-01-01T00:00:00Z'),
          expires_at: new Date('2026-12-31T00:00:00Z'),
        },
        {
          id: 's-4',
          user_id: 'u-1',
          session_token: 'desktop-session',
          ip_address: null,
          user_agent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)',
          started_at: new Date('2026-01-01T00:00:00Z'),
          last_active_at: new Date('2026-01-01T00:00:00Z'),
          expires_at: new Date('2026-12-31T00:00:00Z'),
        },
        {
          id: 's-5',
          user_id: 'u-1',
          session_token: 'cli-session',
          ip_address: null,
          user_agent: 'curl/8.4.0',
          started_at: new Date('2026-01-01T00:00:00Z'),
          last_active_at: new Date('2026-01-01T00:00:00Z'),
          expires_at: new Date('2026-12-31T00:00:00Z'),
        },
      ]);
      const result = await service.getSessionDetails(
        'u-1',
        't-1',
        null,
        tenantWideScope,
      );
      expect(result[0].device_type).toBe('tablet');
      expect(result[1].device_type).toBe('desktop');
      expect(result[2].device_type).toBe('unknown');
      expect(result.every((session) => !session.is_current)).toBe(true);
      expect(result[0].user_name).toBeUndefined();
      expect(result[0].user_email).toBeUndefined();
      expect(result[0].tenant_name).toBeUndefined();
    });
  });

  // Feature 80 US-80.3 / BP-BLUEPRINT-0429-AC-001 (D4 anchor).
  it('never reports a supply-chain control as enforced without current scan evidence', async () => {
    const RUNNING = {
      artifact_digest: 'a'.repeat(64),
      catalogue_digest: 'c'.repeat(64),
      environment: 'test',
    };
    const OLD_BUILD = 'b'.repeat(64);
    const now = Date.now();
    const row = (
      kind: string,
      result: string,
      population_count: number,
      o: Record<string, unknown> = {},
    ) => ({
      artifact_digest: RUNNING.artifact_digest,
      catalogue_digest: RUNNING.catalogue_digest,
      surface: 'backend',
      kind,
      result,
      population_count,
      captured_at: new Date(now - 60_000),
      ...o,
    });
    const evidence = jest.fn();
    const keys = jest.fn();
    prisma.release_evidence = { findMany: evidence };
    prisma.encryption_key_versions = { findMany: keys };
    prisma.profiles.findUnique.mockResolvedValue(null);
    const identity = currentArtifactIdentity as jest.Mock;
    const flagsOf = async () => {
      const { enforcement } = await service.getSettings('u-1');
      const { notes: _notes, ...flags } = enforcement.supply_chain!;
      return flags;
    };
    const ALL_FALSE = {
      supply_chain_scans: false,
      build_provenance: false,
      sbom: false,
      security_headers: false,
      key_versioning: false,
    };

    // 1. Unknown running artifact: nothing is enforced, whatever the table says.
    evidence.mockResolvedValue([row('SCAN', 'PASS', 10)]);
    keys.mockResolvedValue([]);
    expect(await flagsOf()).toEqual(ALL_FALSE);
    expect(evidence).not.toHaveBeenCalled();

    // 2. Known artifact, adverse evidence: a removed scanner target (zero
    //    population), a later FAIL superseding a PASS, evidence for an older
    //    build, future-dated evidence, and an incomplete keyring all stay false.
    identity.mockReturnValueOnce(RUNNING);
    evidence.mockResolvedValue([
      row('SCAN', 'PASS', 0),
      row('PROVENANCE', 'FAIL', 4, { captured_at: new Date(now - 1_000) }),
      row('PROVENANCE', 'PASS', 4, { captured_at: new Date(now - 120_000) }),
      row('SBOM', 'PASS', 9, { artifact_digest: OLD_BUILD }),
      row('HEADERS', 'PASS', 3, { captured_at: new Date(now + 3_600_000) }),
    ]);
    keys.mockResolvedValue([{ purpose: KEY_PURPOSES[0], state: 'ACTIVE' }]);
    expect(await flagsOf()).toEqual(ALL_FALSE);
    expect(evidence).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          surface: 'backend',
          artifact_digest: RUNNING.artifact_digest,
          catalogue_digest: RUNNING.catalogue_digest,
        }),
        take: 100,
      }),
    );

    // 3. Unreadable evidence is missing evidence, never a pass.
    identity.mockReturnValueOnce(RUNNING);
    evidence.mockRejectedValue(new Error('relation does not exist'));
    keys.mockRejectedValue(new Error('relation does not exist'));
    expect(await flagsOf()).toEqual(ALL_FALSE);

    // 4. Positive control: current, populated, passing evidence for the
    //    running artifact (and one ACTIVE key per purpose) is reported true,
    //    so the false answers above are not vacuous.
    identity.mockReturnValueOnce(RUNNING);
    evidence.mockResolvedValue([
      row('SCAN', 'PASS', 12),
      row('PROVENANCE', 'PASS', 1),
      row('SBOM', 'PASS', 340),
      row('HEADERS', 'PASS', 7),
    ]);
    keys.mockResolvedValue(
      KEY_PURPOSES.map((purpose) => ({ purpose, state: 'ACTIVE' })),
    );
    expect(await flagsOf()).toEqual({
      supply_chain_scans: true,
      build_provenance: true,
      sbom: true,
      security_headers: true,
      key_versioning: true,
    });
  });
});
