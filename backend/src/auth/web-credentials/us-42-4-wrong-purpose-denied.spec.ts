/**
 * Feature 42 US-42.4 (BP-SESSION-ELEVATE-AC-001): an elevation granted for one
 * purpose is not reusable for another operation, after 15 minutes, after the
 * session rotates (BFF refresh bumps the generation), or after the factor is
 * removed. Exercised through the guards that protect the real routes.
 */
import type { ExecutionContext } from '@nestjs/common';
import { ErrorCode } from '../../common/errors/error-codes';
import { RecentReauthGuard } from '../recent-reauth.guard';
import { PurposeElevationGuard } from './purpose-elevation.guard';
import { PurposeElevationVerifier } from './purpose-elevation.helper';
import { SessionElevationStore } from './session-elevation.store';
import {
  ELEVATION_WINDOW_MS,
  type ElevationPurpose,
} from './session-elevation.policy';

jest.mock('../bff-request-intake.guard', () => ({
  hasValidatedBffPrincipal: (req: { __bff?: boolean }) => req.__bff === true,
}));
const mockRevokeAll = jest.fn(async () => ({ count: 1 }));
jest.mock('../session-tracking.helper', () => ({
  revokeAllUserSessions: (...args: unknown[]) => mockRevokeAll(...(args as [])),
}));

const T0 = Date.UTC(2026, 10, 12, 9, 0, 0);
const SCOPE = {
  tenantId: 't1',
  userId: 'u1',
  sessionId: 's1',
  sessionGeneration: 4,
};

function world() {
  const rows: Array<Record<string, unknown>> = [];
  const matches = (
    row: Record<string, unknown>,
    where: Record<string, unknown>,
  ) => Object.entries(where).every(([k, v]) => row[k] === v);
  const session_elevations = {
    updateMany: jest.fn(
      async ({
        where,
        data,
      }: {
        where: Record<string, unknown>;
        data: Record<string, unknown>;
      }) => {
        let count = 0;
        for (const row of rows)
          if (matches(row, where)) {
            Object.assign(row, data);
            count += 1;
          }
        return { count };
      },
    ),
    create: jest.fn(async ({ data }: { data: Record<string, unknown> }) => {
      rows.push({ revoked_at: null, ...data });
      return data;
    }),
    findFirst: jest.fn(
      async ({ where }: { where: Record<string, unknown> }) =>
        [...rows].reverse().find((row) => matches(row, where)) ?? null,
    ),
  };
  const tx = { session_elevations };
  const prisma = {
    ...tx,
    $transaction: jest.fn(async (cb: (t: typeof tx) => unknown) => cb(tx)),
  };
  const store = new SessionElevationStore(prisma as never);
  const state = {
    now: T0 + 1000,
    generation: SCOPE.sessionGeneration,
    factors: [{ providerFactorId: 'f1', factorVersion: 1 }],
  };
  const runtimeSlice = {
    context: {
      policy: { sessionHandle: () => 'handle-1' },
      store: {
        load: async () => ({
          binding: {
            userId: 'u1',
            tenantId: 't1',
            sessionId: 's1',
            generation: state.generation,
          },
        }),
      },
      crypto: { digestHandle: () => 'digest-1' },
    },
    purposeElevation: new PurposeElevationVerifier({
      bindings: { active: async () => state.factors } as never,
      elevations: store,
      now: () => state.now,
    }),
  } as never;
  const grant = (purpose: ElevationPurpose) =>
    store.grant(SCOPE, purpose, { id: 'f1', version: 1 }, 'PASSWORD_TOTP', T0);
  return {
    store,
    state,
    grant,
    reauth: new RecentReauthGuard({} as never, runtimeSlice),
    lifecycle: new PurposeElevationGuard(runtimeSlice),
  };
}

function http(controller: string, handler: string) {
  const request = {
    __bff: true,
    user: { userId: 'u1', tenant_id: 't1', role: 'school_admin', sub: 'u1' },
  };
  return {
    getType: () => 'http',
    getClass: () => ({ name: controller }),
    getHandler: () => ({ name: handler }),
    switchToHttp: () => ({ getRequest: () => request }),
  } as unknown as ExecutionContext;
}
const roleGrant = () => http('UserRolesController', 'assignRole');
const tenantStatus = () => http('PlatformTenantsController', 'updateTenant');

async function outcome(p: Promise<unknown>) {
  try {
    await p;
    return 'ALLOWED';
  } catch (error) {
    return (error as { code?: string }).code ?? 'THREW';
  }
}
const DENIED = ErrorCode.AUTH_ELEVATION_REQUIRED;

describe('US-42.4 elevation for one purpose is denied for every other use', () => {
  beforeEach(() => mockRevokeAll.mockClear());

  it('a ROLE_GRANT elevation is denied for TENANT_LIFECYCLE', async () => {
    const w = world();
    await w.grant('ROLE_GRANT');
    await expect(outcome(w.reauth.canActivate(roleGrant()))).resolves.toBe(
      'ALLOWED',
    );
    await expect(
      outcome(w.lifecycle.canActivate(tenantStatus())),
    ).resolves.toBe(DENIED);
  });

  it('a FACTOR_CHANGE elevation is denied for ROLE_GRANT', async () => {
    const w = world();
    await w.grant('FACTOR_CHANGE');
    await expect(outcome(w.reauth.canActivate(roleGrant()))).resolves.toBe(
      DENIED,
    );
  });

  it('expires at exactly 15 minutes (half-open window)', async () => {
    const w = world();
    await w.grant('ROLE_GRANT');
    w.state.now = T0 + ELEVATION_WINDOW_MS - 1;
    await expect(outcome(w.reauth.canActivate(roleGrant()))).resolves.toBe(
      'ALLOWED',
    );
    w.state.now = T0 + ELEVATION_WINDOW_MS;
    expect(ELEVATION_WINDOW_MS).toBe(15 * 60 * 1000);
    await expect(outcome(w.reauth.canActivate(roleGrant()))).resolves.toBe(
      DENIED,
    );
  });

  it('a rotated session (BFF refresh bumps the generation) is denied', async () => {
    const w = world();
    await w.grant('ROLE_GRANT');
    w.state.generation = SCOPE.sessionGeneration + 1;
    await expect(outcome(w.reauth.canActivate(roleGrant()))).resolves.toBe(
      DENIED,
    );
  });

  it('explicit rotation revocation ends the elevation', async () => {
    const w = world();
    await w.grant('TENANT_LIFECYCLE');
    await w.store.endForSessionRotation({
      tenantId: 't1',
      userId: 'u1',
      sessionId: 's1',
    });
    await expect(
      outcome(w.lifecycle.canActivate(tenantStatus())),
    ).resolves.toBe(DENIED);
  });

  it('removing the factor ends the elevation and every session', async () => {
    const w = world();
    await w.grant('ROLE_GRANT');
    await w.store.endAssuranceOnFactorChange({ tenantId: 't1', userId: 'u1' });
    expect(mockRevokeAll).toHaveBeenCalledTimes(1);
    await expect(outcome(w.reauth.canActivate(roleGrant()))).resolves.toBe(
      DENIED,
    );
  });

  it('a factor no longer active (removed at the provider) denies even an unrevoked row', async () => {
    const w = world();
    await w.grant('ROLE_GRANT');
    w.state.factors = [];
    await expect(outcome(w.reauth.canActivate(roleGrant()))).resolves.toBe(
      DENIED,
    );
    w.state.factors = [{ providerFactorId: 'f1', factorVersion: 2 }];
    await expect(outcome(w.reauth.canActivate(roleGrant()))).resolves.toBe(
      DENIED,
    );
  });
});
