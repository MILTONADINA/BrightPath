import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  ExecutionContext,
  GoneException,
  RequestMethod,
  UnauthorizedException,
} from '@nestjs/common';
import {
  GUARDS_METADATA,
  METHOD_METADATA,
  PATH_METADATA,
  ROUTE_ARGS_METADATA,
} from '@nestjs/common/constants';
import { getMetadataStorage } from 'class-validator';
import { ServiceRoleBearerGuard } from '../common/guards/service-role-bearer.guard';
import { LmsVideoWebhookController } from '../integrations/lms-video-webhook.controller';
import { FileScanResultController } from '../files/lifecycle/file-scan-result.controller';
import { PaymentProviderCallbackController } from '../finance-collection/provider/provider-callback.controller';
import { StripeSettlementController } from '../finance/stripe-settlement.controller';
import { MobileMoneySettlementController } from '../finance/mobile-money-settlement.controller';
import { AuthHookController } from './auth-hook.controller';
import { PasskeyController } from './passkey.controller';
import { OAuthCeremonyController } from '../auth-ceremonies/oauth-ceremony.controller';
import { ProviderCeremonyController } from './web-ceremonies/provider-ceremony.controller';
import { AuthVerificationController } from './auth-verification.controller';
import { BffWebSessionController } from './bff-web-session.controller';
import { RecoveryCeremonyController } from './web-ceremonies/recovery-ceremony.controller';
import { RecoveryController } from '../auth-ceremonies/recovery.controller';
import { NativeSessionController } from './native-session.controller';
import { AuthUsernameController } from './auth-username.controller';
import { SignupPersonBffController } from '../signup-integration/signup-person-bff.controller';

/**
 * Preflight G2.5 (checklist line 64, "no tenant effects"): the remaining 33
 * public routes of public-surface-allowlist.G25.spec.ts (24 IDENTITY_CEREMONY,
 * 9 MACHINE_CALLBACK). These cannot be shown free of every effect (a provider
 * settlement writes tenant money by design), so the proof is at the boundary
 * that decides WHO may choose a tenant:
 *
 *  1. TENANT-SELECTOR LEDGER: the exact request inputs (validated body/query
 *     DTO properties and path params) through which an unauthenticated
 *     caller could name a tenant, school or organisation, per route. A new
 *     selector on any of the 29 routes fails until reviewed.
 *  2. RULE: a route that accepts a tenant selector is either behind the
 *     machine credential (ServiceRoleBearerGuard, behaviour proven below) or
 *     is the one named exception whose handler always refuses with 410
 *     (POST /auth/username/lookup-email, behaviour proven below).
 *  3. The machine credential refuses every request that does not carry the
 *     exact service-role bearer.
 */

const SELECTOR = /tenant|school|organi[sz]ation/i;

type Target = readonly [
  controller: new (...args: never[]) => object,
  handler: string,
];
const TARGETS: ReadonlyArray<readonly [label: string, ...Target]> = [
  ['POST /auth/native/session/revoke', NativeSessionController, 'revoke'],
  ['POST /auth/oauth/callback', OAuthCeremonyController, 'callback'],
  ['POST /auth/oauth/start', OAuthCeremonyController, 'start'],
  [
    'POST /auth/passkeys/authentication/options',
    PasskeyController,
    'authenticationOptions',
  ],
  [
    'POST /auth/passkeys/authentication/verify',
    PasskeyController,
    'verifyAuthentication',
  ],
  ['POST /auth/recovery/complete', RecoveryController, 'completeRecovery'],
  ['POST /auth/recovery/request', RecoveryController, 'request'],
  ['POST /auth/setup/complete', RecoveryController, 'completeSetup'],
  [
    'POST /auth/username/lookup-email',
    AuthUsernameController,
    'lookupEmailByUsername',
  ],
  ['POST /auth/verification/generate', AuthVerificationController, 'generate'],
  ['POST /auth/verification/resend', AuthVerificationController, 'resend'],
  ['POST /auth/verification/verify', AuthVerificationController, 'verify'],
  ['POST /auth/web-session/login', BffWebSessionController, 'login'],
  ['POST /auth/web-session/logout', BffWebSessionController, 'logout'],
  [
    'POST /auth/web-session/provider/callback',
    ProviderCeremonyController,
    'callback',
  ],
  [
    'POST /auth/web-session/provider/start',
    ProviderCeremonyController,
    'start',
  ],
  [
    'POST /auth/web-session/recovery/complete',
    RecoveryCeremonyController,
    'completeRecovery',
  ],
  [
    'POST /auth/web-session/recovery/start',
    RecoveryCeremonyController,
    'startRecovery',
  ],
  ['POST /auth/web-session/refresh', BffWebSessionController, 'refresh'],
  [
    'POST /auth/web-session/setup/complete',
    RecoveryCeremonyController,
    'completeSetup',
  ],
  [
    'GET /auth/resolve-username/:username',
    AuthUsernameController,
    'resolveUsername',
  ],
  ['GET /practice/signup/resume', SignupPersonBffController, 'resume'],
  ['POST /practice/signup/bootstrap', SignupPersonBffController, 'bootstrap'],
  ['POST /practice/signup/confirm', SignupPersonBffController, 'confirm'],
  ['POST /practice/signup/register', SignupPersonBffController, 'register'],
  [
    'POST /integrations/video/webhooks/:accountRef',
    LmsVideoWebhookController,
    'receive',
  ],
  [
    'POST /internal/auth-hooks/login-attempt',
    AuthHookController,
    'recordLoginAttempt',
  ],
  ['POST /internal/files/:id/scan-result', FileScanResultController, 'record'],
  [
    'POST /internal/mobile-money/settle',
    MobileMoneySettlementController,
    'settle',
  ],
  [
    'POST /internal/stripe/apply-financial-effect',
    StripeSettlementController,
    'applyFinancialEffect',
  ],
  [
    'POST /internal/stripe/reconcile-subscription',
    StripeSettlementController,
    'reconcile',
  ],
  [
    'POST /internal/stripe/reserve-subscription',
    StripeSettlementController,
    'reserve',
  ],
  [
    'POST /payments/providers/:operationId/callbacks',
    PaymentProviderCallbackController,
    'receive',
  ],
];

/** Request inputs through which a caller can name a tenant/school/organisation. */
const SELECTOR_LEDGER: Readonly<Record<string, readonly string[]>> = {
  'POST /auth/username/lookup-email': ['tenantId'],
  'POST /internal/mobile-money/settle': ['tenant_id'],
  'POST /internal/stripe/apply-financial-effect': ['tenant_id'],
  'POST /internal/stripe/reconcile-subscription': ['tenant_id'],
  'POST /internal/stripe/reserve-subscription': ['tenant_id'],
};

/** Exceptions to rule 2 that are not machine routes: the handler always refuses (tested below). */
const DISABLED_REFUSAL = new Set(['POST /auth/username/lookup-email']);
const MACHINE = 'POST /internal/';

function fullPath(controller: object, handler: unknown): string {
  const base = Reflect.getMetadata(PATH_METADATA, controller) as unknown;
  const path = Reflect.getMetadata(PATH_METADATA, handler as object) as unknown;
  const parts = [base, path]
    .flatMap((p) => (Array.isArray(p) ? p : [p]))
    .flatMap((p) => String(p ?? '').split('/'))
    .filter(Boolean);
  return `/${parts.join('/')}`;
}

function handlerOf(
  controller: new (...args: never[]) => object,
  name: string,
): (...a: never[]) => unknown {
  const handler = (controller.prototype as Record<string, unknown>)[name];
  if (typeof handler !== 'function')
    throw new Error(`${controller.name}.${name} is not a handler`);
  return handler as (...a: never[]) => unknown;
}

function labelOf(
  controller: new (...args: never[]) => object,
  name: string,
): string {
  const handler = handlerOf(controller, name);
  const method = Reflect.getMetadata(METHOD_METADATA, handler) as number;
  return `${RequestMethod[method]} ${fullPath(controller, handler)}`;
}

function selectorsOf(
  controller: new (...args: never[]) => object,
  name: string,
): string[] {
  const args = (Reflect.getMetadata(ROUTE_ARGS_METADATA, controller, name) ??
    {}) as Record<string, { index: number; data?: string }>;
  const types = (Reflect.getMetadata(
    'design:paramtypes',
    controller.prototype,
    name,
  ) ?? []) as unknown[];
  const found = new Set<string>();
  for (const arg of Object.values(args)) {
    if (typeof arg.data === 'string' && SELECTOR.test(arg.data))
      found.add(arg.data);
    const type = types[arg.index];
    if (
      typeof type !== 'function' ||
      [String, Object, Number, Boolean].includes(type as never)
    )
      continue;
    for (const meta of getMetadataStorage().getTargetValidationMetadatas(
      type as never,
      '',
      false,
      false,
    )) {
      if (SELECTOR.test(meta.propertyName)) found.add(meta.propertyName);
    }
  }
  return [...found].sort();
}

function guardNames(
  controller: new (...args: never[]) => object,
  name: string,
): string[] {
  return [controller, handlerOf(controller, name)].flatMap((target) =>
    (
      (Reflect.getMetadata(GUARDS_METADATA, target) ?? []) as Array<{
        name?: string;
      }>
    ).map((g) => g.name ?? '?'),
  );
}

describe('G2.5 ceremony and machine public routes: who may name a tenant', () => {
  it('the 33 targets are exactly the IDENTITY_CEREMONY and MACHINE_CALLBACK rows of the pinned allow-list', () => {
    const pinned = readFileSync(
      join(__dirname, 'public-surface-allowlist.G25.spec.ts'),
      'utf8',
    );
    const rows = [
      ...pinned.matchAll(
        /\[\s*'((?:GET|POST) [^']+)',\s*'(IDENTITY_CEREMONY|MACHINE_CALLBACK)'/g,
      ),
    ].map((m) => m[1]);
    expect(TARGETS).toHaveLength(33);
    expect(TARGETS.map(([label]) => label).sort()).toEqual([...rows].sort());
  });

  it.each(TARGETS)(
    '%s: the declared label is the route the controller actually serves',
    (label, controller, name) => {
      expect(labelOf(controller, name)).toBe(label);
    },
  );

  it('the tenant-selector inputs of every target equal the reviewed ledger exactly', () => {
    const actual = Object.fromEntries(
      TARGETS.map(
        ([label, controller, name]) =>
          [label, selectorsOf(controller, name)] as const,
      ).filter(([, selectors]) => selectors.length > 0),
    );
    expect(actual).toEqual(SELECTOR_LEDGER);
  });

  it('a route that accepts a tenant selector is machine-credentialed or a disabled refusal, never open', () => {
    for (const [label, controller, name] of TARGETS) {
      if (selectorsOf(controller, name).length === 0) continue;
      const guards = guardNames(controller, name);
      if (label.startsWith(MACHINE))
        expect(guards).toContain('ServiceRoleBearerGuard');
      else expect(DISABLED_REFUSAL.has(label)).toBe(true);
    }
  });

  it('the one non-machine selector route refuses every call before reading or writing anything', async () => {
    // lookup-email names a tenantId in its DTO but its handler is the disabled
    // refusal (410) and the controller prototype is used without any dependency.
    const controller = Object.create(
      AuthUsernameController.prototype,
    ) as AuthUsernameController;
    await expect(
      controller.lookupEmailByUsername({
        username: 'someone',
        tenantId: 'tenant-chosen-by-caller',
      }),
    ).rejects.toBeInstanceOf(GoneException);
    await expect(controller.resolveUsername('someone')).rejects.toBeInstanceOf(
      GoneException,
    );
  });
});

describe('G2.5 ServiceRoleBearerGuard: the machine credential is exact', () => {
  const secret = 'service-role-secret-for-g25';
  const saved = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const guard = new ServiceRoleBearerGuard();
  const ctx = (authorization?: string): ExecutionContext =>
    ({
      switchToHttp: () => ({
        getRequest: () => ({ headers: { authorization } }),
      }),
    }) as ExecutionContext;

  beforeEach(() => {
    process.env.SUPABASE_SERVICE_ROLE_KEY = secret;
  });
  afterAll(() => {
    if (saved === undefined) delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    else process.env.SUPABASE_SERVICE_ROLE_KEY = saved;
  });

  it('admits only the exact bearer', () => {
    expect(guard.canActivate(ctx(`Bearer ${secret}`))).toBe(true);
  });

  it.each([
    undefined,
    '',
    secret,
    'Bearer wrong',
    `bearer ${secret}`,
    `Bearer ${secret} `,
  ])('refuses authorization %p', (authorization) => {
    expect(() => guard.canActivate(ctx(authorization))).toThrow(
      UnauthorizedException,
    );
  });

  it('refuses even the right-looking bearer when the secret is not configured', () => {
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    expect(() => guard.canActivate(ctx('Bearer undefined'))).toThrow(
      UnauthorizedException,
    );
  });
});
