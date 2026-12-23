// INV-VERIFY-024-CLASS: Enumerates every backend production source to derive the public route surface and asserts it equals the allowlist.
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { RequestMethod } from '@nestjs/common';
import {
  GUARDS_METADATA,
  METHOD_METADATA,
  PATH_METADATA,
} from '@nestjs/common/constants';
import { IS_PUBLIC_KEY } from './public.decorator';

/**
 * Preflight G2.5 (docs/architecture/PREFLIGHT_CHECKLIST.md line 64): the
 * public/pre-auth surface is explicitly enumerated. Every route that carries
 * `@Public()` (handler or class level) is discovered by reflection over every
 * controller in `src`, and the discovered set must equal PUBLIC_SURFACE exactly:
 * a new public route, a removed one or a changed per-route guard composition
 * fails this spec until the pinned list is reviewed and updated.
 *
 * Each entry names its effect class. Only the classes proven by
 * public-surface-effects.G25.spec.ts and public-surface-token-bound.G25.spec.ts
 * are claimed tenant-effect free; the rest
 * are pinned here and remain NOT_PROVEN for "no tenant effect" (see the
 * NOT_PROVEN test below and the G2.5 row of V1_PREFLIGHT_EVIDENCE.md).
 */
type EffectClass =
  | 'GLOBAL_REFERENCE_READ' // global, tenant-less data only (proven)
  | 'DISABLED_IN_V1' // always refused before any domain effect (proven)
  | 'ANONYMOUS_TELEMETRY' // no persistence without a verified tenant (proven)
  | 'IDENTITY_CEREMONY' // acts on the caller's own credential/session
  | 'TOKEN_BOUND' // server-issued secret / content address; no tenant write (proven)
  | 'OWN_SCHOOL_PROVISIONING' // creates the caller's own new school
  | 'MACHINE_CALLBACK'; // authority is a machine credential or signature

const PROVEN_NO_TENANT_EFFECT: readonly EffectClass[] = [
  'GLOBAL_REFERENCE_READ',
  'DISABLED_IN_V1',
  'ANONYMOUS_TELEMETRY',
  'TOKEN_BOUND',
];

type Entry = readonly [route: string, cls: EffectClass, guards: string];

const SG = 'SupabaseGuard';
const SR = 'SupabaseGuard,RolesGuard';
const CR = 'CeremonyReleaseGuard';
const SRB = 'ServiceRoleBearerGuard';

/** Pinned allow-list: `METHOD /path`, effect class, exact route-level guards. */
const PUBLIC_SURFACE: readonly Entry[] = [
  ['GET /app/version-check', 'GLOBAL_REFERENCE_READ', ''],
  ['GET /auth/resolve-username/:username', 'IDENTITY_CEREMONY', SG],
  ['GET /auth/signup-intents/:token', 'TOKEN_BOUND', SR],
  ['GET /onboarding/invitation/:token', 'TOKEN_BOUND', SR],
  ['GET /organization/country-presets', 'GLOBAL_REFERENCE_READ', SR],
  ['GET /organization/locales', 'GLOBAL_REFERENCE_READ', SR],
  [
    'GET /recruitment/public/requisitions',
    'DISABLED_IN_V1',
    'RecruitmentPublicIntakeDisabledGuard',
  ],
  ['GET /settings/countries', 'GLOBAL_REFERENCE_READ', SR],
  ['GET /settings/countries/:id', 'GLOBAL_REFERENCE_READ', SR],
  ['GET /tertiary/certificates/:hash/verification', 'TOKEN_BOUND', ''],
  ['POST /contact', 'DISABLED_IN_V1', ''],
  ['POST /public/leads', 'DISABLED_IN_V1', 'AdmissionsReleaseGuard'],
  [
    'POST /auth/native/session/revoke',
    'IDENTITY_CEREMONY',
    'NativeSessionChannelGuard,SupabaseGuard',
  ],
  ['POST /auth/oauth/callback', 'IDENTITY_CEREMONY', CR],
  ['POST /auth/oauth/start', 'IDENTITY_CEREMONY', CR],
  [
    'POST /auth/passkeys/authentication/options',
    'IDENTITY_CEREMONY',
    `${CR},${SG}`,
  ],
  [
    'POST /auth/passkeys/authentication/verify',
    'IDENTITY_CEREMONY',
    `${CR},${SG}`,
  ],
  ['POST /auth/recovery/complete', 'IDENTITY_CEREMONY', CR],
  ['POST /auth/recovery/request', 'IDENTITY_CEREMONY', CR],
  ['POST /auth/setup/complete', 'IDENTITY_CEREMONY', CR],
  ['POST /auth/signup-intents/send-resume', 'TOKEN_BOUND', SR],
  ['POST /auth/username/lookup-email', 'IDENTITY_CEREMONY', SG],
  ['POST /auth/verification/generate', 'IDENTITY_CEREMONY', SR],
  ['POST /auth/verification/resend', 'IDENTITY_CEREMONY', SR],
  ['POST /auth/verification/verify', 'IDENTITY_CEREMONY', SR],
  [
    'POST /auth/web-session/login',
    'IDENTITY_CEREMONY',
    'AbuseBudgetGuard,PasswordLoginBudgetGuard',
  ],
  ['POST /auth/web-session/logout', 'IDENTITY_CEREMONY', ''],
  ['POST /auth/web-session/provider/callback', 'IDENTITY_CEREMONY', ''],
  ['POST /auth/web-session/provider/start', 'IDENTITY_CEREMONY', ''],
  ['POST /auth/web-session/recovery/complete', 'IDENTITY_CEREMONY', ''],
  ['POST /auth/web-session/recovery/start', 'IDENTITY_CEREMONY', ''],
  ['POST /auth/web-session/refresh', 'IDENTITY_CEREMONY', ''],
  ['POST /auth/web-session/setup/complete', 'IDENTITY_CEREMONY', ''],
  [
    'POST /integrations/video/webhooks/:accountRef',
    'MACHINE_CALLBACK',
    'LmsVideoCallbackAccountThrottlerGuard',
  ],
  [
    'POST /internal/auth-hooks/login-attempt',
    'MACHINE_CALLBACK',
    `${CR},AuthHookSecretGuard,AuthHookCallbackContractGuard`,
  ],
  ['POST /internal/files/:id/scan-result', 'MACHINE_CALLBACK', SRB],
  [
    'POST /internal/mobile-money/settle',
    'MACHINE_CALLBACK',
    `InboundProviderCallbackSeparationGuard,${SRB}`,
  ],
  ['POST /internal/stripe/apply-financial-effect', 'MACHINE_CALLBACK', SRB],
  ['POST /internal/stripe/reconcile-subscription', 'MACHINE_CALLBACK', SRB],
  ['POST /internal/stripe/reserve-subscription', 'MACHINE_CALLBACK', SRB],
  ['POST /logs/errors', 'ANONYMOUS_TELEMETRY', SR],
  ['POST /onboarding/invitation/preview', 'TOKEN_BOUND', SR],
  [
    'POST /payments/providers/:operationId/callbacks',
    'MACHINE_CALLBACK',
    'FinanceCollectionOperationContractGuard',
  ],
  // Practice sign-up (public-surface-practice-signup.G25.spec.ts). Sign-up has
  // no account yet, so no session guard can apply.
  // Reads the stage of the caller's own custody cookie, nothing else.
  ['GET /practice/signup/resume', 'IDENTITY_CEREMONY', ''],
  // Issues that custody; refuses a caller who already holds one.
  ['POST /practice/signup/bootstrap', 'IDENTITY_CEREMONY', ''],
  // Checks the server-held challenge of the caller's own registration.
  ['POST /practice/signup/confirm', 'IDENTITY_CEREMONY', ''],
  // Registers the person who holds the custody cookie.
  ['POST /practice/signup/register', 'IDENTITY_CEREMONY', ''],
  // Opens the confirmed person's own new school; the body names no tenant.
  ['POST /practice/signup/school', 'OWN_SCHOOL_PROVISIONING', ''],
];

const SRC = join(__dirname, '..');

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) return sourceFiles(full);
    const prod =
      entry.name.endsWith('.ts') &&
      !entry.name.endsWith('.spec.ts') &&
      !entry.name.endsWith('.test.ts') &&
      !entry.name.endsWith('.d.ts');
    return prod ? [full] : [];
  });
}

const FILES = sourceFiles(SRC).map((file) => ({
  file,
  text: readFileSync(file, 'utf8'),
}));
const CONTROLLER_FILES = FILES.filter(({ text }) =>
  /^\s*@Controller\(/m.test(text),
).map(({ file }) => file);

function routePath(...parts: unknown[]): string {
  const segments = parts
    .flatMap((part) => (Array.isArray(part) ? part : [part]))
    .flatMap((part) => String(part ?? '').split('/'))
    .filter(Boolean);
  return `/${segments.join('/')}`;
}

function guardNames(...targets: object[]): string {
  return targets
    .flatMap(
      (target) =>
        (Reflect.getMetadata(GUARDS_METADATA, target) ?? []) as Array<{
          name?: string;
        }>,
    )
    .map((guard) => guard.name ?? '?')
    .join(',');
}

type Discovered = { route: string; guards: string };

function discoverPublicRoutes(): Discovered[] {
  const found: Discovered[] = [];
  for (const file of CONTROLLER_FILES) {
    const mod = require(file) as Record<string, unknown>;
    for (const value of Object.values(mod)) {
      if (typeof value !== 'function') continue;
      const base: unknown = Reflect.getMetadata(PATH_METADATA, value);
      if (base === undefined) continue;
      const classPublic = Reflect.getMetadata(IS_PUBLIC_KEY, value) === true;
      const proto = value.prototype as Record<string, unknown>;
      for (const name of Object.getOwnPropertyNames(proto)) {
        const handler = proto[name];
        if (typeof handler !== 'function') continue;
        const method: unknown = Reflect.getMetadata(METHOD_METADATA, handler);
        if (typeof method !== 'number') continue;
        const publicHandler =
          Reflect.getMetadata(IS_PUBLIC_KEY, handler) === true;
        if (!publicHandler && !classPublic) continue;
        const path: unknown = Reflect.getMetadata(PATH_METADATA, handler);
        found.push({
          route: `${RequestMethod[method]} ${routePath(base, path)}`,
          guards: guardNames(value, handler),
        });
      }
    }
  }
  return found.sort((a, b) => a.route.localeCompare(b.route));
}

const discovered = discoverPublicRoutes();

describe('G2.5 public/pre-auth surface is a closed, pinned allow-list', () => {
  it('the pinned allow-list itself has no duplicate route', () => {
    const routes = PUBLIC_SURFACE.map(([route]) => route);
    expect(new Set(routes).size).toBe(routes.length);
  });

  it('enumeration is non-vacuous (controllers were actually loaded)', () => {
    expect(CONTROLLER_FILES.length).toBeGreaterThan(100);
    expect(discovered.length).toBeGreaterThan(0);
  });

  it('every @Public() route in src is exactly one allow-list entry', () => {
    const pinned = PUBLIC_SURFACE.map(([route]) => route).sort((a, b) =>
      a.localeCompare(b),
    );
    expect(discovered.map(({ route }) => route)).toEqual(pinned);
  });

  it('each public route keeps exactly its pinned route-level guards', () => {
    const pinned = Object.fromEntries(
      PUBLIC_SURFACE.map(([route, , guards]) => [route, guards]),
    );
    const actual = Object.fromEntries(
      discovered.map(({ route, guards }) => [route, guards]),
    );
    expect(actual).toEqual(pinned);
  });

  it('@Public() is only ever applied inside a controller source file', () => {
    const outside = FILES.filter(
      ({ file, text }) =>
        /^\s*@Public\(\)/m.test(text) && !CONTROLLER_FILES.includes(file),
    ).map(({ file }) => relative(SRC, file));
    expect(outside).toEqual([]);
  });

  it('the public metadata key is set only by the Public decorator', () => {
    const setters = FILES.filter(({ text }) =>
      /SetMetadata\(\s*(IS_PUBLIC_KEY|['"]isPublic['"])/.test(text),
    ).map(({ file }) => relative(SRC, file));
    expect(setters).toEqual(['auth/public.decorator.ts']);
  });

  it('the bypass TCB (every reader of the public flag) is a pinned set', () => {
    const readers = FILES.filter(
      ({ file, text }) =>
        text.includes('IS_PUBLIC_KEY') &&
        relative(SRC, file) !== 'auth/public.decorator.ts',
    )
      .map(({ file }) => relative(SRC, file))
      .sort((a, b) => a.localeCompare(b));
    expect(readers).toEqual([
      'auth/mfa-policy.guard.ts',
      'auth/must-change-password.guard.ts',
      'auth/native-session-channel-guard.ts',
      'auth/roles.guard.ts',
      'auth/supabase.guard.ts',
      'common/guards/subscription.guard.ts',
      'common/interceptors/client-version.interceptor.ts',
      // A public route has no signed-in tenant to judge; every write among them
      // is decided in the closed lists of INV-AUTHZ-559.
      'school-standing/school-read-only.guard.ts',
      'tenancy-lifecycle/authority-generation.guard.ts',
      'tenancy-lifecycle/lifecycle-boundary.guard.ts',
    ]);
  });

  it('NOT_PROVEN: no-tenant-effect for ceremony and machine routes', () => {
    // Deny-by-default ledger: these classes are enumerated and guard-pinned but
    // this spec does not prove them free of tenant effects. Machine routes
    // settle tenant effects by design (provider settlement, scan results) and
    // ceremonies act on the caller's own credential, so the G2.5 criterion
    // "cannot perform ordinary tenant effects" stays unproven for them.
    const unproven = PUBLIC_SURFACE.filter(
      ([, cls]) => !PROVEN_NO_TENANT_EFFECT.includes(cls),
    ).length;
    // 29 before the five practice sign-up routes joined; none of the five is
    // claimed tenant-effect free here (school creates a tenant).
    expect(unproven).toBe(34);
  });
});
