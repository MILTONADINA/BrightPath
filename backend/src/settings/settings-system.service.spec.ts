import { Test, TestingModule } from '@nestjs/testing';
import { SettingsSystemService } from './settings-system.service';
import { PrismaService } from '../prisma/prisma.service';
import { CountryProfilesService } from './country-profiles.service';
import { DomainException } from '../common/errors';
import {
  evaluateCountryProfileRelease,
  COUNTRY_PROFILE_RELEASE_OPERATIONS,
  RELEASE_PROFILE_SOURCE_NOT_CONFIGURED,
  type ActiveReleaseProfileSnapshot,
} from './country-profiles-release.helper';
import {
  RELEASE_FAILURE_CATALOGUE,
  RELEASE_FAILURE_KINDS,
} from '../common/release-recovery/failure-catalogue';
import { decideInitiatedPaymentRecovery } from '../common/release-recovery/initiated-payment-reconciliation.helper';
import { planStagedRecovery } from '../common/release-recovery/staged-recovery.helper';
import {
  PROFILE_ROLLBACK_REFUSED_TOTAL,
  SERVICE_PAUSED_USER_STATE,
  VERIFIER_NOT_CONFIGURED,
  type ProfileSignatureVerifier,
  type ReleaseArtifactDescriptor,
  type ReleaseProfileEnvelope,
} from '../common/release-recovery/release-recovery.types';

/** A roster that names nobody. */
const nobody = {
  decide: () =>
    Promise.resolve({
      granted: false as const,
      reason: 'ROSTER_UNAVAILABLE' as const,
    }),
};
/** Release admission is the second lock of a restricted runtime only. */
function restrictedRuntime(): () => void {
  const saved = process.env.NODE_ENV;
  process.env.NODE_ENV = 'production';
  return () => {
    process.env.NODE_ENV = saved;
  };
}

describe('SettingsSystemService', () => {
  let service: SettingsSystemService;

  const mockPrisma = {
    system_settings: { upsert: jest.fn() },
    tenants: { findUnique: jest.fn(), update: jest.fn() },
    fee_structures: { count: jest.fn().mockResolvedValue(0) },
    // Atomic jsonb top-level merge (mergeTenantSettings); the settings blob is
    // no longer read-modify-written through tenants.update.
    $executeRaw: jest.fn().mockResolvedValue(1),
    $queryRaw: jest.fn().mockResolvedValue([]),
    $transaction: jest.fn(),
  };

  beforeEach(async () => {
    mockPrisma.$transaction.mockImplementation(
      async (work: (tx: typeof mockPrisma) => unknown) => work(mockPrisma),
    );
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SettingsSystemService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();
    service = module.get<SettingsSystemService>(SettingsSystemService);
  });

  afterEach(() => jest.clearAllMocks());

  describe('upsertSystemSetting', () => {
    it('upserts on the (tenant, category, key) composite key', async () => {
      mockPrisma.system_settings.upsert.mockResolvedValue({ id: 's1' });
      await service.upsertSystemSetting('t-1', 'theme', { dark: true });

      expect(mockPrisma.system_settings.upsert).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            tenant_id_category_key: {
              tenant_id: 't-1',
              category: 'general',
              key: 'theme',
            },
          },
          create: expect.objectContaining({
            tenant_id: 't-1',
            category: 'general',
            key: 'theme',
          }),
        }),
      );
    });

    it('honours an explicit category and updatedBy', async () => {
      mockPrisma.system_settings.upsert.mockResolvedValue({ id: 's2' });
      await service.upsertSystemSetting(
        't-1',
        'limit',
        { max: 5 },
        'billing',
        'admin-1',
      );
      const arg = mockPrisma.system_settings.upsert.mock.calls[0][0];
      expect(arg.where.tenant_id_category_key.category).toBe('billing');
      expect(arg.create.updated_by).toBe('admin-1');
      expect(arg.update.updated_by).toBe('admin-1');
    });
  });

  describe('updateLocalization', () => {
    it('throws NotFound when the tenant is missing', async () => {
      mockPrisma.tenants.findUnique.mockResolvedValue(null);
      await expect(
        service.updateLocalization('t-x', { currency: 'NGN' }),
      ).rejects.toThrow('Tenant not found');
    });

    it('merges settings ATOMICALLY (jsonb ||) and updates timezone/currency scalars', async () => {
      mockPrisma.tenants.findUnique.mockResolvedValue({
        id: 't-1',
        currency: 'KES',
      });
      mockPrisma.tenants.update.mockResolvedValue({ id: 't-1' });

      await service.updateLocalization('t-1', {
        timezone: 'Africa/Lagos',
        currency: 'NGN',
        settings: { date_format: 'DD/MM/YYYY' },
      });

      // The settings patch is merged via an atomic jsonb concat (no whole-column
      // read-modify-write that could clobber a concurrent sub-key save).
      // Call 0 is the fee-catalog advisory lock (effect-only, INV-CONC-037).
      expect(mockPrisma.$executeRaw).toHaveBeenCalledTimes(2);
      const sql = mockPrisma.$executeRaw.mock.calls[1][0] as {
        values: unknown[];
      };
      expect(sql.values).toContain(
        JSON.stringify({ date_format: 'DD/MM/YYYY' }),
      );
      // tenants.update carries ONLY the scalar columns, never settings.
      const data = mockPrisma.tenants.update.mock.calls[0][0].data;
      expect(data.timezone).toBe('Africa/Lagos');
      expect(data.currency).toBe('NGN');
      expect(data).not.toHaveProperty('settings');
    });

    it('canonicalizes lowercase currency for direct service callers', async () => {
      mockPrisma.tenants.findUnique.mockResolvedValue({
        id: 't-1',
        currency: 'kes',
      });
      mockPrisma.tenants.update.mockResolvedValue({ id: 't-1' });

      await service.updateLocalization('t-1', { currency: ' ngn ' });

      expect(mockPrisma.tenants.update.mock.calls[0][0].data.currency).toBe(
        'NGN',
      );
    });

    it('serializes the currency check and update under the shared fee-catalog DB lock', async () => {
      mockPrisma.tenants.findUnique.mockResolvedValue({
        id: 't-1',
        currency: 'KES',
      });
      mockPrisma.tenants.update.mockResolvedValue({ id: 't-1' });
      await service.updateLocalization('t-1', { currency: 'NGN' });
      expect(mockPrisma.$transaction).toHaveBeenCalledTimes(1);
      const lock = mockPrisma.$executeRaw.mock.calls[0][0] as {
        strings: string[];
        values: unknown[];
      };
      expect(lock.strings.join(' ')).toContain('pg_advisory_xact_lock');
      expect(lock.values.join(' ')).toContain('fee-structure-catalog');
      expect(
        mockPrisma.fee_structures.count.mock.invocationCallOrder[0],
      ).toBeLessThan(mockPrisma.tenants.update.mock.invocationCallOrder[0]);
    });

    it('rejects an unknown currency before any write', async () => {
      mockPrisma.tenants.findUnique.mockResolvedValue({
        id: 't-1',
        currency: 'KES',
      });
      await expect(
        service.updateLocalization('t-1', { currency: 'ZZZ' }),
      ).rejects.toThrow(/supported ISO 4217/i);
      expect(mockPrisma.tenants.update).not.toHaveBeenCalled();
    });

    it('merges the settings patch atomically without a prior settings read', async () => {
      mockPrisma.tenants.findUnique.mockResolvedValue({
        id: 't-1',
        currency: 'KES',
      });
      mockPrisma.tenants.update.mockResolvedValue({ id: 't-1' });
      await service.updateLocalization('t-1', {
        settings: { theme: 'dark' },
      });
      const sql = mockPrisma.$executeRaw.mock.calls[1][0] as {
        values: unknown[];
      };
      expect(sql.values).toContain(JSON.stringify({ theme: 'dark' }));
      const data = mockPrisma.tenants.update.mock.calls[0][0].data;
      expect(data).not.toHaveProperty('settings');
      expect(data).not.toHaveProperty('timezone');
      expect(data).not.toHaveProperty('currency');
    });

    it('refuses to re-denominate existing fee templates through localization', async () => {
      mockPrisma.tenants.findUnique.mockResolvedValue({
        id: 't-1',
        currency: 'KES',
      });
      mockPrisma.fee_structures.count.mockResolvedValue(1);

      await expect(
        service.updateLocalization('t-1', {
          currency: 'USD',
          settings: { date_format: 'MM/DD/YYYY' },
        }),
      ).rejects.toThrow(/fee templates exist/i);
      expect(mockPrisma.fee_structures.count).toHaveBeenCalledWith({
        where: { tenant_id: 't-1', deleted_at: null },
      });
      // Only the advisory lock ran; the settings patch was never written.
      expect(mockPrisma.$executeRaw).toHaveBeenCalledTimes(1);
      expect(
        (mockPrisma.$executeRaw.mock.calls[0][0] as { values: unknown[] })
          .values,
      ).not.toContain(JSON.stringify({ date_format: 'MM/DD/YYYY' }));
      expect(mockPrisma.tenants.update).not.toHaveBeenCalled();
    });

    it('only stamps updated_at when no fields are supplied', async () => {
      mockPrisma.tenants.findUnique.mockResolvedValue({
        settings: { language: 'en' },
      });
      mockPrisma.tenants.update.mockResolvedValue({ id: 't-1' });
      await service.updateLocalization('t-1', {});
      const data = mockPrisma.tenants.update.mock.calls[0][0].data;
      expect(data).not.toHaveProperty('settings');
      expect(data.updated_at).toBeInstanceOf(Date);
    });
  });
});

/**
 * Feature 11 D3 anchors (FR-007 / US-11.3, `BP-RELEASE-RECOVERY-001`): the
 * server primitives that make country-profile selection and catalogue
 * publication depend on the active release profile. Written, not yet run.
 */
describe('country profiles server primitives', () => {
  const NOW = Date.parse('2026-11-12T12:00:00.000Z');
  const SELECT = COUNTRY_PROFILE_RELEASE_OPERATIONS.SELECT;
  const PUBLISH = COUNTRY_PROFILE_RELEASE_OPERATIONS.CATALOGUE_PUBLISH;
  const acceptAll: ProfileSignatureVerifier = () => ({
    valid: true,
    verifier_ref: 'test-only-verifier',
  });
  const rejectAll: ProfileSignatureVerifier = () => ({
    valid: false,
    reason: 'SIGNATURE_INVALID',
  });
  const artifact: ReleaseArtifactDescriptor = {
    artifact_digest: 'sha256:artifact-a',
    catalogue_digest: 'sha256:catalogue-a',
    catalogue_operation_ids: [SELECT, PUBLISH, 'op.fees.pay'],
    supported_profile_schema_versions: { min: 1, max: 1 },
  };
  const envelope = (
    over: Partial<ReleaseProfileEnvelope> = {},
  ): ReleaseProfileEnvelope => ({
    profile_id: 'profile-ng-1',
    sequence: 7,
    profile_schema_version: 1,
    artifact_digest: artifact.artifact_digest,
    catalogue_digest: artifact.catalogue_digest,
    effective_from: '2026-11-01T00:00:00.000Z',
    expires_at: '2026-12-01T00:00:00.000Z',
    state: 'ENABLED',
    operations: [SELECT, 'op.fees.pay'],
    signature_ref: 'sig-1',
    ...over,
  });
  const source =
    (over: Partial<ActiveReleaseProfileSnapshot> = {}) =>
    () => ({
      envelope: envelope(),
      artifact,
      controlPlane: {
        status: 'REACHABLE' as const,
        anti_rollback_high_water_mark: 7,
      },
      verifier: acceptAll,
      ...over,
    });

  function untouchedPrisma() {
    const handler: ProxyHandler<object> = {
      get: () => {
        throw new Error('domain read before release admission');
      },
    };
    return new Proxy({}, handler) as unknown as PrismaService;
  }

  it('BP-RELEASE-AC-010: A compromise/game-day exercise proves detection, emergency', () => {
    // Each listed failure, as the control plane would present it, exposes no
    // executable operation and never reads as a healthy profile.
    const presented: Record<string, ActiveReleaseProfileSnapshot> = {
      SUSPENSION: source({ envelope: envelope({ state: 'SUSPENDED' }) })(),
      EMERGENCY_DISABLE: source({
        envelope: envelope({ operations: ['op.fees.pay'] }),
      })(),
      MANIFEST_OR_KEY_COMPROMISE: source({ verifier: rejectAll })(),
      CORRUPT_CATALOGUE: source({
        envelope: envelope({ catalogue_digest: 'sha256:corrupt' }),
      })(),
      PARTIAL_DEPLOYMENT: source({
        artifact: { ...artifact, artifact_digest: 'sha256:artifact-b' },
      })(),
      MIGRATION_FAILURE: source({
        artifact: {
          ...artifact,
          supported_profile_schema_versions: { min: 2, max: 2 },
        },
      })(),
      CONFIGURATION_DRIFT: source({
        artifact: { ...artifact, catalogue_operation_ids: ['op.fees.pay'] },
      })(),
      LOST_ACTIVATION_RESPONSE: source({
        envelope: envelope({ sequence: 8 }),
      })(),
      CONTROL_PLANE_OUTAGE: source({
        controlPlane: {
          status: 'UNREACHABLE',
          anti_rollback_high_water_mark: 7,
        },
      })(),
    };
    for (const failure of RELEASE_FAILURE_KINDS) {
      const verdict = evaluateCountryProfileRelease(
        SELECT,
        NOW,
        () => presented[failure],
      );
      expect(verdict).toMatchObject({
        executable: false,
        user_state: SERVICE_PAUSED_USER_STATE,
        activates: false,
      });
      expect(RELEASE_FAILURE_CATALOGUE[failure]).toMatchObject({
        enables_new_operations: false,
        treats_unavailability_as_healthy: false,
        receipt_immutable: true,
      });
    }
    expect(
      evaluateCountryProfileRelease(
        SELECT,
        NOW,
        () => presented.CONTROL_PLANE_OUTAGE,
      ),
    ).toMatchObject({
      refusal: 'CONTROL_PLANE_UNREACHABLE',
      authority_unavailable: true,
    });
    // Known-good recovery restores the same operation; nothing new appears.
    expect(evaluateCountryProfileRelease(SELECT, NOW, source())).toMatchObject({
      executable: true,
      activates: false,
    });
    expect(evaluateCountryProfileRelease(PUBLISH, NOW, source())).toMatchObject(
      {
        executable: false,
        refusal: 'OPERATION_NOT_IN_PROFILE',
        authority_unavailable: false,
      },
    );
  });

  it('BP-BLUEPRINT-0336-R03-AC-001: Missing/expired/invalidly signed profile and rollback attempts', async () => {
    const cases: [string, () => ActiveReleaseProfileSnapshot, string][] = [
      ['missing', source({ envelope: null }), 'PROFILE_MISSING'],
      [
        'expired',
        source({
          envelope: envelope({ expires_at: '2026-11-10T00:00:00.000Z' }),
        }),
        'PROFILE_EXPIRED',
      ],
      [
        'invalidly signed',
        source({ verifier: rejectAll }),
        'SIGNATURE_INVALID',
      ],
      [
        'unverifiable (ADR-007 unaccepted)',
        source({ verifier: VERIFIER_NOT_CONFIGURED }),
        'VERIFIER_NOT_CONFIGURED',
      ],
      [
        'rolled back',
        source({ envelope: envelope({ sequence: 6 }) }),
        'PROFILE_ROLLBACK_REFUSED',
      ],
      [
        'control plane unknown',
        source({
          controlPlane: { status: 'UNKNOWN', anti_rollback_high_water_mark: 7 },
        }),
        'CONTROL_PLANE_UNKNOWN',
      ],
      [
        'source throws',
        () => {
          throw new Error('store down');
        },
        'RELEASE_PROFILE_SOURCE_ERROR',
      ],
    ];
    for (const [, src, refusal] of cases) {
      for (const op of [SELECT, PUBLISH]) {
        expect(evaluateCountryProfileRelease(op, NOW, src)).toMatchObject({
          executable: false,
          refusal,
        });
      }
    }
    expect(evaluateCountryProfileRelease(SELECT, NOW, cases[4][1]).metric).toBe(
      PROFILE_ROLLBACK_REFUSED_TOTAL,
    );

    // The shipped default denies; the service refuses before any domain read.
    expect(
      evaluateCountryProfileRelease(
        SELECT,
        NOW,
        RELEASE_PROFILE_SOURCE_NOT_CONFIGURED,
      ),
    ).toMatchObject({ executable: false, authority_unavailable: true });
    const restore = restrictedRuntime();
    const svc = new CountryProfilesService(untouchedPrisma(), nobody);
    const caller = {
      tenantId: 't-1',
      actorId: 'a-1',
      requestedOrganizationId: 'o-1',
    };
    const selectError = await svc
      .select(caller, {
        country_code: 'NG',
        version: 1,
        intent_id: 'i-1',
      } as never)
      .catch((error: unknown) => error as DomainException);
    expect(selectError).toBeInstanceOf(DomainException);
    expect((selectError as DomainException).code).toBe(
      'RELEASE.AUTHORITY.UNAVAILABLE',
    );
    expect((selectError as DomainException).getStatus()).toBe(503);
    await expect(
      svc.upsertCatalogue('a-1', 'NG', { version: 2 } as never),
    ).rejects.toMatchObject({ code: 'RELEASE.AUTHORITY.UNAVAILABLE' });

    // Staged recovery restores only the intended compatible pair.
    const knownGood = { artifact, profile: envelope() };
    const target = {
      artifact,
      profile: envelope({ sequence: 8, state: 'STAGED', operations: [SELECT] }),
    };
    expect(
      planStagedRecovery(target, knownGood, { verifier: acceptAll }),
    ).toMatchObject({ accepted: true, known_good_retained: true });
    expect(
      planStagedRecovery(
        {
          artifact: { ...artifact, artifact_digest: 'sha256:x' },
          profile: target.profile,
        },
        knownGood,
        { verifier: acceptAll },
      ),
    ).toMatchObject({ accepted: false });
    expect(planStagedRecovery(target, knownGood)).toMatchObject({
      accepted: false,
      refusal: 'VERIFIER_NOT_CONFIGURED',
    });
    restore();
  });

  it('BP-BLUEPRINT-0386-R02-AC-001: Remove operation metadata and revoke a profile during an initiated', () => {
    const removed = source({
      envelope: envelope({ operations: ['op.fees.pay'] }),
    });
    const revoked = source({ envelope: envelope({ state: 'REVOKED' }) });
    expect(evaluateCountryProfileRelease(SELECT, NOW, removed)).toMatchObject({
      executable: false,
      refusal: 'OPERATION_NOT_IN_PROFILE',
    });
    expect(evaluateCountryProfileRelease(SELECT, NOW, revoked)).toMatchObject({
      executable: false,
      refusal: 'PROFILE_NOT_ENABLED',
    });

    const payment = {
      payment_id: 'pay-1',
      intent_id: 'intent-1',
      tenant_id: 't-1',
      school_id: 'o-1',
      status: 'INITIATED' as const,
      admitted_at: '2026-11-12T11:00:00.000Z',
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
      expect(
        decideInitiatedPaymentRecovery(
          { kind: 'NEW_BUSINESS_EFFECT', operation_id: SELECT },
          context,
        ),
      ).toMatchObject({
        outcome: 'DENIED',
        refusal: 'NEW_BUSINESS_EFFECT_DENIED',
      });
      expect(
        decideInitiatedPaymentRecovery(
          {
            kind: 'RECONCILE_INITIATED_PAYMENT',
            operation_id: 'op.payments.reconcile',
            payment_id: 'pay-1',
            intent_id: 'intent-1',
            tenant_id: 't-1',
            school_id: 'o-1',
            action: 'QUERY_PROVIDER_STATUS',
          },
          context,
        ),
      ).toMatchObject({
        outcome: 'RECONCILIATION_ALLOWED',
        creates_new_effect: false,
      });
    }
  });
});
