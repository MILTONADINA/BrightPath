/**
 * AUTH-041 (cloud wave C20, H1): an elevation for one purpose, tenant,
 * principal, session or session generation never satisfies another, and the
 * route map (keyed by controller and handler NAMES) cannot silently lose a
 * route when a controller or handler is renamed.
 *
 * The elevation store here is ADVERSARIAL: it returns the one stored grant for
 * every lookup, whatever the query asked for, so the decision rests on
 * evaluateElevation (session-elevation.policy.ts) and not on a Prisma `where`.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { PATH_METADATA, METHOD_METADATA } from '@nestjs/common/constants';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { ErrorCode } from '../../common/errors/error-codes';
import type { FactorBindingRow } from '../web-ceremonies/mfa-binding.store';
import {
  ELEVATION_PURPOSE_ROUTES,
  elevationPurposeFor,
} from './elevation-purpose-routes';
import { PurposeElevationGuard } from './purpose-elevation.guard';
import {
  PurposeElevationVerifier,
  type PurposeElevationRuntime,
} from './purpose-elevation.helper';
import {
  ELEVATION_PURPOSES,
  evaluateElevation,
  type ElevationPurpose,
  type ElevationRecord,
  type ElevationRequest,
} from './session-elevation.policy';

jest.mock('../bff-request-intake.guard', () => ({
  hasValidatedBffPrincipal: (req: { __bff?: boolean }) => req.__bff === true,
}));

const T0 = Date.UTC(2026, 11, 4, 9, 0, 0);
const NOW = T0 + 60_000;

interface Binding {
  readonly tenantId: string | null;
  readonly userId: string;
  readonly sessionId: string;
  readonly generation: number;
}

const TENANT_SESSION: Binding = {
  tenantId: 'tenant-a',
  userId: 'user-a',
  sessionId: 'session-a',
  generation: 3,
};
const PLATFORM_SESSION: Binding = { ...TENANT_SESSION, tenantId: null };

function factor(): FactorBindingRow {
  return {
    id: 'binding-1',
    userId: 'user-a',
    providerFactorId: 'factor-1',
    status: 'ACTIVE',
    factorVersion: 1,
    enrolmentSessionId: 'session-a',
    enrolmentGeneration: 1,
    enrolmentHandleDigest: 'digest',
    enrolmentTenantId: 'tenant-a',
    replacesBindingId: null,
    lastVerifiedStep: null,
    pendingExpiresAt: new Date(T0),
  };
}

function grantRecord(
  purpose: string,
  overrides: Partial<ElevationRecord> = {},
): ElevationRecord {
  return {
    tenantId: 'tenant-a',
    userId: 'user-a',
    sessionId: 'session-a',
    sessionGeneration: 3,
    purpose,
    factorId: 'factor-1',
    factorVersion: 1,
    grantedAt: new Date(T0),
    expiresAt: new Date(T0 + 15 * 60_000),
    revokedAt: null,
    ...overrides,
  };
}

function runtime(
  session: Binding,
  stored: ElevationRecord,
): PurposeElevationRuntime {
  return {
    context: {
      policy: { sessionHandle: () => 'handle-1' },
      store: {
        load: async () => ({
          binding: {
            sessionId: session.sessionId,
            userId: session.userId,
            scope: session.tenantId === null ? 'identity' : 'tenant',
            tenantId: session.tenantId,
            generation: session.generation,
          },
          credentials: { accessToken: 'synthetic', refreshToken: 'synthetic' },
          idleExpiresAt: new Date(NOW + 60_000),
          absoluteExpiresAt: new Date(NOW + 60_000),
        }),
      },
      crypto: { digestHandle: () => 'digest-1' },
    },
    purposeElevation: new PurposeElevationVerifier({
      bindings: { active: async () => [factor()] },
      // Adversarial store: ignores the query and returns the stored grant.
      elevations: {
        decide: async (request: ElevationRequest, nowMs?: number) =>
          evaluateElevation(stored, request, nowMs ?? NOW),
      },
      platformOperator: async () => true,
      now: () => NOW,
    }),
  };
}

function bffRequest(session: Binding) {
  return {
    __bff: true,
    user: {
      userId: session.userId,
      tenant_id: session.tenantId,
      role: 'synthetic',
      sub: session.userId,
      sessionId: session.sessionId,
    },
  };
}

const mappedRoutes = Object.entries(ELEVATION_PURPOSE_ROUTES).flatMap(
  ([controllerName, handlers]) =>
    Object.entries(handlers).map(([handlerName, purpose]) => ({
      controllerName,
      handlerName,
      purpose,
    })),
);

async function outcome(
  rt: PurposeElevationRuntime,
  session: Binding,
  { controllerName, handlerName }: (typeof mappedRoutes)[number],
): Promise<string> {
  const controller = { [controllerName]: class {} }[controllerName];
  const handler = { [handlerName]: () => undefined }[handlerName];
  const context = new ExecutionContextHost(
    [bffRequest(session)],
    controller,
    handler,
  );
  try {
    await new PurposeElevationGuard(rt).canActivate(context);
    return 'ALLOWED';
  } catch (error) {
    const code: unknown = Reflect.get(Object(error), 'code');
    return typeof code === 'string' ? code : 'THREW';
  }
}

const sessionFor = (purpose: ElevationPurpose) =>
  purpose.startsWith('PLATFORM_') ? PLATFORM_SESSION : TENANT_SESSION;
const routed = [...new Set(mappedRoutes.map(({ purpose }) => purpose))];

describe('AUTH-041 elevation is bound to purpose, tenant, principal, session and generation', () => {
  it('AUTH-041: the map covers at least three elevation purposes', () => {
    expect(routed.length).toBeGreaterThanOrEqual(3);
  });

  it.each(mappedRoutes)(
    'AUTH-041: $controllerName.$handlerName admits its exact $purpose grant',
    async (route) => {
      const { purpose } = route;
      const session = sessionFor(purpose);
      const rt = runtime(
        session,
        grantRecord(purpose, { tenantId: session.tenantId }),
      );
      await expect(outcome(rt, session, route)).resolves.toBe('ALLOWED');
    },
  );

  it.each(mappedRoutes)(
    'AUTH-041: $controllerName.$handlerName refuses every purpose other than $purpose',
    async (route) => {
      const { purpose } = route;
      const session = sessionFor(purpose);
      const otherPurposes = ELEVATION_PURPOSES.filter((p) => p !== purpose);
      expect(otherPurposes.length).toBeGreaterThan(0);
      for (const other of otherPurposes) {
        const rt = runtime(
          session,
          grantRecord(other, { tenantId: session.tenantId }),
        );
        await expect(outcome(rt, session, route)).resolves.toBe(
          ErrorCode.AUTH_ELEVATION_REQUIRED,
        );
      }
    },
  );

  it.each([
    ['another tenant', { tenantId: 'tenant-b' }],
    ['another principal', { userId: 'user-b' }],
    ['another session', { sessionId: 'session-b' }],
    ['an earlier session generation', { sessionGeneration: 2 }],
    ['a replaced factor version', { factorVersion: 0 }],
    ['an expired window', { expiresAt: new Date(NOW) }],
    ['a revoked grant', { revokedAt: new Date(T0 + 1) }],
  ] as const)(
    'AUTH-041: a same-purpose grant from %s is 403 AUTH.ELEVATION.REQUIRED',
    async (_label, overrides) => {
      expect(mappedRoutes.length).toBeGreaterThan(0);
      for (const route of mappedRoutes) {
        const { purpose } = route;
        const session = sessionFor(purpose);
        const rt = runtime(
          session,
          grantRecord(purpose, { tenantId: session.tenantId, ...overrides }),
        );
        await expect(outcome(rt, session, route)).resolves.toBe(
          ErrorCode.AUTH_ELEVATION_REQUIRED,
        );
      }
    },
  );

  it('AUTH-041: a tenant-scoped grant never satisfies a platform route and vice versa', async () => {
    const platformRoutes = mappedRoutes.filter(
      ({ purpose }) => purpose === 'PLATFORM_ROLE_GRANT',
    );
    const tenantRoutes = mappedRoutes.filter(
      ({ purpose }) => purpose === 'ROLE_GRANT',
    );
    expect(platformRoutes.length).toBeGreaterThan(0);
    expect(tenantRoutes.length).toBeGreaterThan(0);
    const platformRt = runtime(
      PLATFORM_SESSION,
      grantRecord('ROLE_GRANT', { tenantId: null }),
    );
    for (const route of platformRoutes) {
      await expect(outcome(platformRt, PLATFORM_SESSION, route)).resolves.toBe(
        ErrorCode.AUTH_ELEVATION_REQUIRED,
      );
    }
    const tenantRt = runtime(
      TENANT_SESSION,
      grantRecord('PLATFORM_ROLE_GRANT', { tenantId: 'tenant-a' }),
    );
    for (const route of tenantRoutes) {
      await expect(outcome(tenantRt, TENANT_SESSION, route)).resolves.toBe(
        ErrorCode.AUTH_ELEVATION_REQUIRED,
      );
    }
  });
});

/** `export class <Name>` declarations of every *.controller.ts under src. */
function controllerFiles(): Map<string, string> {
  const root = join(__dirname, '..', '..');
  const found = new Map<string, string>();
  const walk = (dir: string) => {
    for (const entry of readdirSync(dir)) {
      const path = join(dir, entry);
      if (statSync(path).isDirectory()) walk(path);
      else if (entry.endsWith('.controller.ts'))
        for (const m of readFileSync(path, 'utf8').matchAll(
          /export class (\w+)/g,
        ))
          found.set(m[1], path);
    }
  };
  walk(root);
  return found;
}

describe('AUTH-041 census: every mapped controller/handler name exists and is a live route', () => {
  it('AUTH-041: each ELEVATION_PURPOSE_ROUTES entry names an @Controller class whose handler carries an HTTP route', async () => {
    const files = controllerFiles();
    const missing: string[] = [];
    for (const [controllerName, handlers] of Object.entries(
      ELEVATION_PURPOSE_ROUTES,
    )) {
      const file = files.get(controllerName);
      if (!file) {
        missing.push(`${controllerName} (no controller class)`);
        continue;
      }
      // Load the real class by its exported name.
      const mod: unknown = await import(file);
      const loaded: unknown = Reflect.get(Object(mod), controllerName);
      if (typeof loaded !== 'function') {
        missing.push(`${controllerName} (not exported)`);
        continue;
      }
      if (Reflect.getMetadata(PATH_METADATA, loaded) === undefined)
        missing.push(`${controllerName} (not an @Controller)`);
      const proto: unknown = Reflect.get(loaded, 'prototype');
      for (const handlerName of Object.keys(handlers)) {
        const method: unknown = Reflect.get(Object(proto), handlerName);
        if (
          typeof method !== 'function' ||
          Reflect.getMetadata(METHOD_METADATA, method) === undefined
        )
          missing.push(`${controllerName}.${handlerName}`);
        expect(elevationPurposeFor(controllerName, handlerName)).not.toBeNull();
      }
    }
    expect(missing).toEqual([]);
  });
});
