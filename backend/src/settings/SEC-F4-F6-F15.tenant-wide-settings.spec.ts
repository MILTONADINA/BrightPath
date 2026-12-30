import {
  BadRequestException,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Type,
} from '@nestjs/common';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { Reflector } from '@nestjs/core';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { PrismaService } from '../prisma/prisma.service';
import { RolesGuard, RoleScopedRequest } from '../auth/roles.guard';
import { SettingsIntegrationsController } from './settings-integrations.controller';
import { SettingsIntegrationsExtController } from './settings-integrations-ext.controller';
import { SettingsController } from './settings.controller';
import { SettingsSystemController } from './settings-system.controller';
import { SettingsDataPrivacyController } from './settings-data-privacy.controller';
import { IntegrationsManagementController } from '../integrations/integrations-management.controller';
import { UpdateTenantLocalizationDto } from './dto/update-tenant-localization.dto';
import { mergeTenantSettings } from '../organization/tenant-settings-merge.helper';

/**
 * SEC-F4 / SEC-F15: tenant-wide settings (payment/SMS/WhatsApp/email/SSO
 * gateway credentials, tenant localization and settings, system settings, AI
 * and admission-number configuration, the tenant's data-deletion request, and
 * integration enablement) have no school discriminator. Per ADR-006 and
 * RBAC.md they need tenant-scope authority: a PRINCIPAL/ADMIN role row scoped
 * to one school (organization_id set) must not reach them, even though
 * RolesGuard admits that row for the route's role list.
 *
 * The test runs the route's real guard chain: RolesGuard (class level) with a
 * live authorization snapshot, then every method-level guard the route
 * declares, exactly as Nest orders them.
 */

const TENANT = 'tenant-1';
const SCHOOL_X = '33333333-3333-3333-3333-333333333333';

function prismaFor(role: string, organizationId: string | null) {
  return {
    // SEC-005 / F5 now reads provider factor existence even without a session.
    // This actor has no verified provider factor and no session elevation.
    $queryRaw: jest.fn().mockResolvedValue([
      {
        factor_id: null,
        elevated_at: null,
        principal_epoch: null,
        has_verified_factor: false,
      },
    ]),
    profiles: {
      findUnique: jest.fn().mockResolvedValue({
        tenant_id: TENANT,
        organization_id: organizationId,
        status: 'active',
        updated_at: new Date('2026-01-01T00:00:00Z'),
        must_change_password: false,
      }),
    },
    tenants: {
      findUnique: jest.fn().mockResolvedValue({
        status: 'active',
        is_active: true,
        subscription_status: 'active',
      }),
    },
    tenant_security_settings: { findUnique: jest.fn().mockResolvedValue(null) },
    public_users: {
      findFirst: jest.fn().mockResolvedValue({
        status: 'active',
        deleted_at: null,
        tenant_id: TENANT,
      }),
    },
    user_sessions: {
      findMany: jest.fn().mockResolvedValue([]),
      findFirst: jest.fn().mockResolvedValue(null),
    },
    user_roles: {
      findMany: jest
        .fn()
        .mockResolvedValue([
          { role, tenant_id: TENANT, organization_id: organizationId },
        ]),
      findFirst: jest.fn(),
    },
    organizations: {
      findMany: jest.fn().mockResolvedValue([]),
      findFirst: jest.fn().mockResolvedValue(null),
    },
    schools: { findMany: jest.fn().mockResolvedValue([]) },
    access_grants: { findMany: jest.fn().mockResolvedValue([]) },
    access_grant_revocations: { findMany: jest.fn().mockResolvedValue([]) },
  } as unknown as PrismaService;
}

function routeContext(
  controller: Type<unknown>,
  handler: (...args: never[]) => unknown,
  request: RoleScopedRequest,
): ExecutionContext {
  return {
    switchToHttp: () => ({ getRequest: () => request }),
    getHandler: () => handler,
    getClass: () => controller,
  } as unknown as ExecutionContext;
}

/** Run RolesGuard, then each method-level guard (all are dependency-free). */
async function runGuardChain(
  controller: Type<unknown>,
  handler: (...args: never[]) => unknown,
  role: string,
  organizationId: string | null,
): Promise<RoleScopedRequest> {
  const request = {
    user: { sub: 'actor-1', tenant_id: TENANT },
    headers: {},
    query: {},
    params: {},
    body: {},
  } as RoleScopedRequest;
  const context = routeContext(controller, handler, request);
  const prisma = prismaFor(role, organizationId);
  await expect(
    new RolesGuard(new Reflector(), prisma).canActivate(context),
  ).resolves.toBe(true);
  expect(prisma.$queryRaw).toHaveBeenCalledTimes(1);
  expect(prisma.$queryRaw).toHaveBeenCalledWith(
    expect.objectContaining({
      sql: expect.stringContaining('FROM auth.mfa_factors f'),
      values: ['actor-1'],
    }),
  );
  const methodGuards = (Reflect.getMetadata(GUARDS_METADATA, handler) ??
    []) as Type<CanActivate>[];
  for (const Guard of methodGuards) {
    await new Guard().canActivate(context);
  }
  return request;
}

type Route = [
  name: string,
  controller: Type<unknown>,
  handler: (...args: never[]) => unknown,
  role: string,
];

const p = <T>(c: { prototype: T }) => c.prototype;
const ROUTES: Route[] = [
  // SEC-F4: tenant-wide gateway credentials.
  [
    'GET /settings/integrations/sms',
    SettingsIntegrationsController,
    p(SettingsIntegrationsController).findSmsSettings,
    'principal',
  ],
  [
    'POST /settings/integrations/sms',
    SettingsIntegrationsController,
    p(SettingsIntegrationsController).upsertSmsSettings,
    'principal',
  ],
  [
    'GET /settings/integrations/whatsapp',
    SettingsIntegrationsController,
    p(SettingsIntegrationsController).findWhatsappSettings,
    'principal',
  ],
  [
    'POST /settings/integrations/whatsapp',
    SettingsIntegrationsController,
    p(SettingsIntegrationsController).upsertWhatsappSettings,
    'admin',
  ],
  // Siblings of SEC-F4: other tenant-wide provider credentials/enablement.
  [
    'GET /settings/integrations/email',
    SettingsIntegrationsExtController,
    p(SettingsIntegrationsExtController).findEmailSettings,
    'principal',
  ],
  [
    'POST /settings/integrations/email',
    SettingsIntegrationsExtController,
    p(SettingsIntegrationsExtController).upsertEmailSettings,
    'principal',
  ],
  [
    'GET /settings/integrations/sso',
    SettingsIntegrationsExtController,
    p(SettingsIntegrationsExtController).findSsoSettings,
    'admin',
  ],
  [
    'POST /settings/integrations/sso',
    SettingsIntegrationsExtController,
    p(SettingsIntegrationsExtController).upsertSsoSettings,
    'principal',
  ],
  [
    'PATCH /integrations/:id',
    IntegrationsManagementController,
    p(IntegrationsManagementController).update,
    'principal',
  ],
  // SEC-F15: tenant-wide settings writers.
  [
    'PATCH /settings/tenants',
    SettingsSystemController,
    p(SettingsSystemController).updateTenant,
    'principal',
  ],
  [
    'POST /settings/system',
    SettingsSystemController,
    p(SettingsSystemController).upsertSystem,
    'admin',
  ],
  // Siblings of SEC-F15: other tenant-keyed configuration rows.
  [
    'POST /settings/ai',
    SettingsController,
    p(SettingsController).upsertAISettings,
    'principal',
  ],
  [
    'PATCH /settings/ai/detailed',
    SettingsController,
    p(SettingsController).updateAISettingsDetailed,
    'principal',
  ],
  [
    'POST /settings/admission-numbers',
    SettingsController,
    p(SettingsController).upsertAdmissionNumberSettings,
    'admin',
  ],
  [
    'POST /settings/data-privacy/deletion-request',
    SettingsDataPrivacyController,
    p(SettingsDataPrivacyController).requestDeletion,
    'principal',
  ],
];

describe('SEC-F4 / SEC-F15 tenant-wide settings need tenant-scope authority', () => {
  it.each(ROUTES)(
    'SEC-F4/SEC-F15 %s refuses a school-scoped role row admitted by RolesGuard',
    async (_name, controller, handler, role) => {
      await expect(
        runGuardChain(controller, handler, role, SCHOOL_X),
      ).rejects.toThrow(ForbiddenException);
    },
  );

  it.each(ROUTES)(
    'SEC-F4/SEC-F15 %s still admits a tenant-wide role row',
    async (_name, controller, handler, role) => {
      const request = await runGuardChain(controller, handler, role, null);
      expect(request.organizationScope).toEqual({
        tenantWide: true,
        organizationIds: [],
      });
    },
  );
});

describe('SEC-F6 PATCH /settings/tenants cannot write reserved tenant settings keys', () => {
  const reservedPatches: Record<string, unknown>[] = [
    { whatsapp: { phone_number_id: '104857600123456' } },
    { WhatsApp: { phone_number_id: '104857600123456' } },
    { config: { branding: {} } },
    { taxConfig: { enabled: true, rate: 100 } },
    { calendar: { terms: [] } },
    { translations: [] },
    { language: 'fr', whatsapp: { access_token: 'x' } },
  ];

  it.each(reservedPatches)(
    'SEC-F6 the DTO refuses reserved key patch %p',
    async (settings) => {
      const dto = plainToInstance(UpdateTenantLocalizationDto, { settings });
      const errors = await validate(dto);
      const settingsErrors = errors.filter((e) => e.property === 'settings');
      expect(settingsErrors).toHaveLength(1);
      expect(settingsErrors[0].constraints).toHaveProperty(
        'noReservedTenantSettingsKey',
      );
    },
  );

  it.each(reservedPatches)(
    'SEC-F6 the merge itself refuses reserved key patch %p without writing',
    async (settings) => {
      const prisma = { $executeRaw: jest.fn().mockResolvedValue(1) };
      await expect(
        mergeTenantSettings(prisma as never, TENANT, settings),
      ).rejects.toThrow(BadRequestException);
      expect(prisma.$executeRaw).not.toHaveBeenCalled();
    },
  );

  it('SEC-F6 ordinary localization keys still merge', async () => {
    const settings = { language: 'fr', date_format: 'DD/MM/YYYY' };
    const dto = plainToInstance(UpdateTenantLocalizationDto, { settings });
    await expect(validate(dto)).resolves.toHaveLength(0);
    const prisma = { $executeRaw: jest.fn().mockResolvedValue(1) };
    await expect(
      mergeTenantSettings(prisma as never, TENANT, settings),
    ).resolves.toBe(1);
  });
});
