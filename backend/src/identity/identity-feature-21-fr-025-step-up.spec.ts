import type { ExecutionContext } from '@nestjs/common';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { ErrorCode } from '../common/errors/error-codes';
import { RecentReauthGuard } from '../auth/recent-reauth.guard';
import {
  SCHOOL_CAPABILITY_KEY,
  SchoolCapabilityGuard,
} from '../auth/role-grants/school-capability.guard';
import {
  ELEVATION_PURPOSE_ROUTES,
  elevationPurposeFor,
} from '../auth/web-credentials/elevation-purpose-routes';
import { PurposeElevationVerifier } from '../auth/web-credentials/purpose-elevation.helper';
import { SessionElevationStore } from '../auth/web-credentials/session-elevation.store';
import type { ElevationPurpose } from '../auth/web-credentials/session-elevation.policy';
import { IdentityInvitationsController } from './identity-invitations.controller';
import {
  InvitationIssueGate,
  InvitationRevokeGate,
} from './identity-invitation-gates.guard';

/**
 * Feature 21 FR-025: issuing or revoking an invitation needs a fresh,
 * purpose-bound step-up (password plus TOTP, 15 minutes) on the BFF channel.
 * The real RecentReauthGuard, the real elevation verifier and the real
 * elevation store decide; only the database rows are an in-memory double.
 */
jest.mock('../auth/bff-request-intake.guard', () => ({
  hasValidatedBffPrincipal: (req: { __bff?: boolean }) => req.__bff === true,
}));
jest.mock('../auth/session-reauth-proof.helper', () => ({
  REAUTH_FRESHNESS_WINDOW_MS: 300000,
  findRecentSessionReauthProof: jest.fn(() => Promise.resolve(null)),
}));

const T0 = Date.UTC(2026, 10, 12, 9, 0, 0);
const MINUTE = 60_000;
const SCOPE = {
  tenantId: 't1',
  userId: 'u1',
  sessionId: 's1',
  sessionGeneration: 3,
};

function elevationDb() {
  const rows: Array<Record<string, unknown>> = [];
  const matches = (row: Record<string, unknown>, w: Record<string, unknown>) =>
    Object.entries(w).every(([k, v]) => row[k] === v);
  const session_elevations = {
    updateMany: jest.fn(
      ({
        where,
        data,
      }: {
        where: Record<string, unknown>;
        data: Record<string, unknown>;
      }) => {
        let count = 0;
        for (const row of rows) {
          if (matches(row, where)) {
            Object.assign(row, data);
            count += 1;
          }
        }
        return Promise.resolve({ count });
      },
    ),
    create: jest.fn(({ data }: { data: Record<string, unknown> }) => {
      rows.push({ revoked_at: null, ...data });
      return Promise.resolve(data);
    }),
    findFirst: jest.fn(({ where }: { where: Record<string, unknown> }) =>
      Promise.resolve(
        [...rows].reverse().find((row) => matches(row, where)) ?? null,
      ),
    ),
  };
  const tx = { session_elevations };
  return {
    ...tx,
    $transaction: jest.fn((cb: (t: typeof tx) => unknown) =>
      Promise.resolve(cb(tx)),
    ),
  };
}

function ceremonies(now: number) {
  const store = new SessionElevationStore(elevationDb() as never);
  const slice = {
    context: {
      policy: { sessionHandle: () => 'handle-1' },
      store: {
        load: () =>
          Promise.resolve({
            binding: {
              userId: 'u1',
              tenantId: 't1',
              sessionId: 's1',
              generation: SCOPE.sessionGeneration,
            },
          }),
      },
      crypto: { digestHandle: () => 'digest-1' },
    },
    purposeElevation: new PurposeElevationVerifier({
      bindings: {
        active: () =>
          Promise.resolve([{ providerFactorId: 'f1', factorVersion: 1 }]),
      } as never,
      elevations: store,
      now: () => now,
    }),
  };
  const grant = (purpose: ElevationPurpose, at = T0) =>
    store.grant(SCOPE, purpose, { id: 'f1', version: 1 }, 'PASSWORD_TOTP', at);
  return { slice: slice as never, grant };
}

function http(handler: 'issue' | 'revoke') {
  return {
    getType: () => 'http',
    getClass: () => IdentityInvitationsController,
    getHandler: () => ({ name: handler }),
    switchToHttp: () => ({
      getRequest: () => ({
        __bff: true,
        user: { userId: 'u1', sub: 'u1', tenant_id: 't1', sessionId: 's1' },
      }),
    }),
  } as unknown as ExecutionContext;
}

async function outcome(guard: RecentReauthGuard, handler: 'issue' | 'revoke') {
  try {
    await guard.canActivate(http(handler));
    return 'ALLOWED';
  } catch (error) {
    return (error as { code?: string }).code ?? (error as Error).name;
  }
}

describe('BP-INVITATION-ISSUE-001 FR-025 issue needs a fresh purpose-bound step-up', () => {
  it('BP-INVITATION-ISSUE-001 FR-025: the issue route runs the release and capability gate, then the step-up guard, and is mapped to a purpose', () => {
    const guards = Reflect.getMetadata(
      GUARDS_METADATA,
      IdentityInvitationsController.prototype.issue,
    ) as unknown[];
    expect(guards).toEqual([
      InvitationIssueGate,
      SchoolCapabilityGuard,
      RecentReauthGuard,
    ]);
    // OWNER-GRANT-001: the capability is the role grant, never a label.
    expect(
      Reflect.getMetadata(
        SCHOOL_CAPABILITY_KEY,
        IdentityInvitationsController.prototype.issue,
      ),
    ).toEqual(['BP-INVITATION-ISSUE-001']);
    expect(elevationPurposeFor('IdentityInvitationsController', 'issue')).toBe(
      'ROLE_GRANT',
    );
  });

  it('BP-INVITATION-ISSUE-001 FR-025: a missing, differently-purposed or stale step-up is refused and only a live one for the purpose admits', async () => {
    const none = ceremonies(T0 + MINUTE);
    expect(
      await outcome(new RecentReauthGuard({} as never, none.slice), 'issue'),
    ).toBe(ErrorCode.AUTH_ELEVATION_REQUIRED);

    const other = ceremonies(T0 + MINUTE);
    await other.grant('FACTOR_CHANGE');
    await other.grant('TENANT_LIFECYCLE');
    expect(
      await outcome(new RecentReauthGuard({} as never, other.slice), 'issue'),
    ).toBe(ErrorCode.AUTH_ELEVATION_REQUIRED);

    const stale = ceremonies(T0 + 16 * MINUTE);
    await stale.grant('ROLE_GRANT');
    expect(
      await outcome(new RecentReauthGuard({} as never, stale.slice), 'issue'),
    ).toBe(ErrorCode.AUTH_ELEVATION_REQUIRED);

    const fresh = ceremonies(T0 + 14 * MINUTE);
    await fresh.grant('ROLE_GRANT');
    expect(
      await outcome(new RecentReauthGuard({} as never, fresh.slice), 'issue'),
    ).toBe('ALLOWED');
  });
});

describe('BP-INVITATION-ISSUE-001 FR-025 revoke needs the same step-up and no weaker path exists', () => {
  it('BP-INVITATION-ISSUE-001 FR-025: the revoke route is gated and mapped, a missing step-up is refused and the purpose-free proof is never a fallback', async () => {
    const guards = Reflect.getMetadata(
      GUARDS_METADATA,
      IdentityInvitationsController.prototype.revoke,
    ) as unknown[];
    expect(guards).toEqual([
      InvitationRevokeGate,
      SchoolCapabilityGuard,
      RecentReauthGuard,
    ]);
    expect(
      Reflect.getMetadata(
        SCHOOL_CAPABILITY_KEY,
        IdentityInvitationsController.prototype.revoke,
      ),
    ).toEqual(['BP-INVITATION-REVOKE-001']);
    expect(
      Object.keys(ELEVATION_PURPOSE_ROUTES.IdentityInvitationsController),
    ).toEqual(['issue', 'revoke']);
    const none = ceremonies(T0 + MINUTE);
    const guard = new RecentReauthGuard({} as never, none.slice);
    expect(await outcome(guard, 'revoke')).toBe(
      ErrorCode.AUTH_ELEVATION_REQUIRED,
    );
    const live = ceremonies(T0 + MINUTE);
    await live.grant('ROLE_GRANT');
    expect(
      await outcome(new RecentReauthGuard({} as never, live.slice), 'revoke'),
    ).toBe('ALLOWED');
    // No ceremonies runtime on the BFF channel: deny, never fall back.
    expect(
      await outcome(new RecentReauthGuard({} as never, null), 'revoke'),
    ).toBe(ErrorCode.AUTH_ELEVATION_REQUIRED);
  });
});
