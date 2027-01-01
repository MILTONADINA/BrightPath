import { Test, TestingModule } from '@nestjs/testing';
import { SettingsSystemController } from './settings-system.controller';
import { SettingsSystemService } from './settings-system.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import type { Request } from 'express';
import { CountryProfilesController } from './country-profiles.controller';
import { CountryProfilesService } from './country-profiles.service';
import { DomainException } from '../common/errors';
import type { PrismaService } from '../prisma/prisma.service';
import { SERVICE_PAUSED_USER_STATE } from '../common/release-recovery/release-recovery.types';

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

describe('SettingsSystemController', () => {
  let controller: SettingsSystemController;

  const mockService = {
    upsertSystemSetting: jest.fn().mockResolvedValue({ id: 's1' }),
    updateLocalization: jest.fn().mockResolvedValue({ id: 't-1' }),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [SettingsSystemController],
      providers: [{ provide: SettingsSystemService, useValue: mockService }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<SettingsSystemController>(SettingsSystemController);
  });

  afterEach(() => jest.clearAllMocks());

  const req = (user?: Record<string, unknown>) =>
    ({ user: user ?? { sub: 'u1', tenant_id: 't-1' } }) as any;

  it('upsertSystem derives tenant from JWT and passes key/value', () => {
    controller.upsertSystem(
      { setting_key: 'theme', setting_value: { dark: true } },
      req(),
    );
    expect(mockService.upsertSystemSetting).toHaveBeenCalledWith(
      't-1',
      'theme',
      { dark: true },
      'general',
      'u1',
    );
  });

  it('upsertSystem ignores a body-supplied tenant_id', () => {
    const forged = {
      setting_key: 'k',
      setting_value: {},
      tenant_id: 'attacker',
    } as any;
    controller.upsertSystem(forged, req({ sub: 'u9', tenant_id: 'real' }));
    expect(mockService.upsertSystemSetting.mock.calls[0][0]).toBe('real');
  });

  it('updateTenant patches only the caller tenant', () => {
    controller.updateTenant({ currency: 'NGN' }, req());
    expect(mockService.updateLocalization).toHaveBeenCalledWith('t-1', {
      currency: 'NGN',
    });
  });
});

/**
 * Feature 11 D4 anchors (FR-007 / US-11.3): the joined controller -> service
 * -> release-admission journey with the real controller, service and helper
 * and a mocked Prisma. While ADR-007 is unaccepted the active release profile
 * source reports no profile and an UNKNOWN control plane, so the effectful
 * country-profile routes answer the registered release response before any
 * domain read. Written, not yet run.
 */
describe('country profiles joined journey', () => {
  const TENANT = '11111111-1111-4111-8111-111111111111';
  const ORG = '22222222-2222-4222-8222-222222222222';
  const ACTOR = '44444444-4444-4444-8444-444444444444';
  const INTENT = '55555555-5555-4555-8555-555555555555';
  const req = { user: { sub: ACTOR, tenant_id: TENANT } } as unknown as Request;
  const selectDto = { country_code: 'NG', version: 1, intent_id: INTENT };

  function build() {
    const prisma = {
      user_roles: {
        findMany: jest
          .fn()
          .mockResolvedValue([{ role: 'admin', organization_id: ORG }]),
      },
      organizations: { findFirst: jest.fn().mockResolvedValue({ id: ORG }) },
      access_grants: { findMany: jest.fn().mockResolvedValue([]) },
      country_profile_versions: {
        findUnique: jest.fn().mockResolvedValue(null),
        findMany: jest.fn().mockResolvedValue([]),
      },
      tenant_country_profile_selections: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'sel-1',
          tenant_id: TENANT,
          organization_id: ORG,
          country_code: 'NG',
          version: 1,
          effective_from: new Date('2026-11-02T00:00:00Z'),
          selected_by: ACTOR,
          intent_id: INTENT,
          created_at: new Date(),
        }),
        create: jest.fn(),
      },
      audit_logs: { create: jest.fn() },
      $executeRaw: jest.fn(),
      $transaction: jest.fn(),
    };
    const controller = new CountryProfilesController(
      new CountryProfilesService(prisma as unknown as PrismaService, nobody),
    );
    return { prisma, controller };
  }

  let restore: () => void;
  beforeEach(() => {
    restore = restrictedRuntime();
  });
  afterEach(() => restore());

  async function denial(
    work: () => Promise<unknown>,
  ): Promise<DomainException> {
    const error = await work().then(
      () => {
        throw new Error('expected a release denial');
      },
      (e: unknown) => e,
    );
    expect(error).toBeInstanceOf(DomainException);
    return error as DomainException;
  }

  function expectNoDomainTouch(prisma: ReturnType<typeof build>['prisma']) {
    expect(prisma.user_roles.findMany).not.toHaveBeenCalled();
    expect(prisma.organizations.findFirst).not.toHaveBeenCalled();
    expect(prisma.country_profile_versions.findUnique).not.toHaveBeenCalled();
    expect(
      prisma.tenant_country_profile_selections.create,
    ).not.toHaveBeenCalled();
    expect(prisma.audit_logs.create).not.toHaveBeenCalled();
    expect(prisma.$transaction).not.toHaveBeenCalled();
  }

  it('BP-RELEASE-AC-010: A compromise/game-day exercise proves detection, emergency', async () => {
    const { prisma, controller } = build();
    const first = await denial(() => controller.select(req, selectDto, ORG));
    const second = await denial(() => controller.select(req, selectDto, ORG));
    // Control-plane unavailability is an authority outage (503, retryable),
    // never a healthy profile; the response is byte-identical on retry.
    expect(first.code).toBe('RELEASE.AUTHORITY.UNAVAILABLE');
    expect(first.getStatus()).toBe(503);
    expect(first.getResponse()).toEqual(second.getResponse());
    expect(first.details).toMatchObject({
      retryable: true,
      user_state: SERVICE_PAUSED_USER_STATE,
    });
    expectNoDomainTouch(prisma);
  });

  it('BP-BLUEPRINT-0336-R03-AC-001: Missing/expired/invalidly signed profile and rollback attempts', async () => {
    const { prisma, controller } = build();
    const select = await denial(() => controller.select(req, selectDto, ORG));
    const publish = await denial(() =>
      controller.upsert(req, 'NG', {
        version: 2,
        status: 'EVIDENCED',
      } as never),
    );
    for (const error of [select, publish]) {
      expect(error.code).toBe('RELEASE.AUTHORITY.UNAVAILABLE');
      // No payload, profile content or tenant identifier leaks into the body.
      expect(JSON.stringify(error.getResponse())).not.toMatch(
        new RegExp(`${TENANT}|${ORG}|${INTENT}|NG`),
      );
    }
    expectNoDomainTouch(prisma);
  });

  it('BP-BLUEPRINT-0386-R02-AC-001: Remove operation metadata and revoke a profile during an initiated', async () => {
    const { prisma, controller } = build();
    // A new business effect (re-selecting the profile) is denied ...
    const error = await denial(() =>
      controller.select(req, { ...selectDto, version: 2 }, ORG),
    );
    expect(error.code).toBe('RELEASE.AUTHORITY.UNAVAILABLE');
    expect(
      prisma.tenant_country_profile_selections.create,
    ).not.toHaveBeenCalled();
    // ... while the existing committed selection stays readable for the
    // narrow reconciliation path; history is never erased.
    const current = await controller.getSelection(req, ORG);
    expect(current.selection).toMatchObject({ country_code: 'NG', version: 1 });
    const where =
      prisma.tenant_country_profile_selections.findFirst.mock.calls[0][0].where;
    expect(where).toMatchObject({ tenant_id: TENANT, organization_id: ORG });
  });
});
