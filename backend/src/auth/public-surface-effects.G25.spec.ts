import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { SupabaseGuard } from './supabase.guard';
import { AuthenticatedRequest } from './authenticated-request.interface';
import { LogsController } from '../logs/logs.controller';
import { PrismaService } from '../prisma/prisma.service';
import { AppController } from '../app.controller';
import { AppService } from '../app.service';
import { AppVersionController } from '../app-version/app-version.controller';
import { OrganizationReferenceController } from '../organization/organization-reference.controller';
import { SettingsCommsService } from '../settings/settings-comms.service';
import { SettingsIntegrationsExtService } from '../settings/settings-integrations-ext.service';
import { EncryptionService } from '../common/encryption.service';
import { RecruitmentPublicIntakeDisabledGuard } from '../recruitment/recruitment-public-intake-disabled.guard';
import { AdmissionsReleaseGuard } from '../admissions/admissions-release.guard';
import { AdmissionsLeadPublicController } from '../admissions/admissions-lead-public.controller';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';

/**
 * Preflight G2.5: behavioural proof that the public classes pinned as
 * GLOBAL_REFERENCE_READ, DISABLED_IN_V1 and ANONYMOUS_TELEMETRY in
 * public-surface-allowlist.G25.spec.ts cause no tenant-scoped effect, and that
 * the authentication bypass for @Public() (SupabaseGuard) is anonymous-only:
 * it never admits a supplied credential unvalidated, so a public route can
 * never act under a caller-chosen tenant principal.
 */

type Req = { headers: Record<string, string>; user?: unknown };

function context(handler: object, cls: object, req: Req): ExecutionContext {
  const http = { getRequest: () => req, getResponse: () => ({}) };
  return Object.assign(Object.create(null), {
    getHandler: () => handler,
    getClass: () => cls,
    switchToHttp: () => http,
  });
}

/** Prisma double recording every model touched; any raw SQL is recorded too. */
function recordingPrisma(): { prisma: PrismaService; touched: string[] } {
  const touched: string[] = [];
  const model = (name: string) => ({
    findMany: () => {
      touched.push(name);
      return Promise.resolve([]);
    },
    findUnique: () => {
      touched.push(name);
      return Promise.resolve(null);
    },
  });
  const prisma = new Proxy(Object.create(PrismaService.prototype), {
    get: (_target, prop) =>
      typeof prop === 'string' && prop.startsWith('$')
        ? () => {
            touched.push(prop);
            return Promise.resolve(0);
          }
        : model(String(prop)),
  });
  return { prisma, touched };
}

describe('G2.5 SupabaseGuard: the @Public() bypass is anonymous-only', () => {
  let guard: SupabaseGuard;
  let passport: jest.Mock;

  beforeEach(() => {
    guard = new SupabaseGuard(new Reflector());
    passport = jest.fn().mockRejectedValue(new UnauthorizedException());
    const passportProto = Object.getPrototypeOf(
      Object.getPrototypeOf(guard),
    ) as object;
    Object.defineProperty(passportProto, 'canActivate', {
      value: passport,
      configurable: true,
      writable: true,
    });
  });

  const publicHandler = LogsController.prototype.logError;
  const privateHandler = LogsController.prototype.logDebug;

  it('admits a credential-less request to a public route with no principal', async () => {
    const req: Req = { headers: { 'x-tenant-id': 'tenant-chosen-by-caller' } };
    await expect(
      guard.canActivate(context(publicHandler, LogsController, req)),
    ).resolves.toBe(true);
    expect(passport).not.toHaveBeenCalled();
    expect(req.user).toBeUndefined();
  });

  it('validates a supplied bearer on a public route and refuses a bad one', async () => {
    const req: Req = { headers: { authorization: 'Bearer forged' } };
    await expect(
      guard.canActivate(context(publicHandler, LogsController, req)),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(passport).toHaveBeenCalledTimes(1);
    expect(req.user).toBeUndefined();
  });

  it('a non-public sibling route without credentials is refused', async () => {
    const req: Req = { headers: {} };
    await expect(
      guard.canActivate(context(privateHandler, LogsController, req)),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(passport).toHaveBeenCalledTimes(1);
  });
});

describe('G2.5 ANONYMOUS_TELEMETRY: POST /logs/errors', () => {
  it('persists nothing tenant-scoped for an anonymous report', async () => {
    const { prisma, touched } = recordingPrisma();
    const req = Object.assign(Object.create(null), {
      headers: { 'x-tenant-id': 'tenant-chosen-by-caller' },
    }) as AuthenticatedRequest;
    const result = await new LogsController(prisma).logError(req, {
      message: 'client crash',
      metadata: { tenant_id: 'tenant-chosen-by-caller' },
    });
    expect(result).toEqual({
      success: true,
      note: 'No tenant context; logged to console',
    });
    expect(touched).toEqual([]);
  });
});

describe('G2.5 DISABLED_IN_V1: refused before any domain effect', () => {
  it('POST /contact always refuses and stores nothing', async () => {
    const service = Object.create(AppService.prototype) as AppService;
    await expect(
      new AppController(service).submitContactForm({
        name: 'n',
        email: 'e@example.org',
        message: 'm',
      } as Parameters<AppController['submitContactForm']>[0]),
    ).rejects.toMatchObject({ status: 503 });
  });

  it('GET /recruitment/public/requisitions is refused by its first guard', () => {
    expect(() =>
      new RecruitmentPublicIntakeDisabledGuard().canActivate(),
    ).toThrow(DomainException);
  });

  it('POST /public/leads is not admitted by FIRST_SCHOOL_PORTAL_V1', () => {
    const guard = new AdmissionsReleaseGuard(new Reflector());
    const ctx = context(
      AdmissionsLeadPublicController.prototype.submit,
      AdmissionsLeadPublicController,
      { headers: {} },
    );
    let refusal: unknown;
    try {
      guard.canActivate(ctx);
    } catch (error) {
      refusal = error;
    }
    expect(refusal).toBeInstanceOf(DomainException);
    expect((refusal as DomainException).code).toBe(
      ErrorCode.RELEASE_OPERATION_DISABLED,
    );
  });
});

describe('G2.5 GLOBAL_REFERENCE_READ: tenant-less data only', () => {
  const schema = readFileSync(
    join(__dirname, '../../prisma/schema.prisma'),
    'utf8',
  );
  const modelBody = (name: string): string =>
    new RegExp(`^model ${name} \\{([\\s\\S]*?)^\\}`, 'm').exec(schema)?.[1] ??
    '';

  it('locales and country presets need no dependency and carry no tenant', () => {
    expect(
      Reflect.getMetadata(
        'design:paramtypes',
        OrganizationReferenceController,
      ) ?? [],
    ).toEqual([]);
    const controller = new OrganizationReferenceController();
    for (const row of controller.getLocales()) expect(row.tenant_id).toBeNull();
    for (const row of controller.getCountryPresets()) {
      expect(row).not.toHaveProperty('tenant_id');
    }
  });

  it('app version-check depends only on configuration, never the database', () => {
    expect(
      Reflect.getMetadata('design:paramtypes', AppVersionController),
    ).toEqual([ConfigService]);
  });

  it('settings countries read only the global country_presets model', async () => {
    const { prisma, touched } = recordingPrisma();
    const encryption = Object.create(
      EncryptionService.prototype,
    ) as EncryptionService;
    await new SettingsCommsService(prisma, encryption).findAllCountries();
    await new SettingsIntegrationsExtService(
      prisma,
      encryption,
    ).findCountryById('KE');
    expect(touched).toEqual(['country_presets', 'country_presets']);
    expect(modelBody('country_presets')).not.toBe('');
    expect(modelBody('country_presets')).not.toMatch(
      /\btenant_id\b|\bschool_id\b/,
    );
  });
});
