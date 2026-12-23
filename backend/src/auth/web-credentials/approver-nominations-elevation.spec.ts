/**
 * Feature 42 FR-009 on feature 30 FR-030: on a browser (BFF_SESSION) session
 * naming and withdrawing an approver need a live ROLE_GRANT elevation, the
 * purpose the role-grant routes use. Listing needs none (FR-032). The real
 * RecentReauthGuard, verifier and elevation store decide.
 */
import type { ExecutionContext } from '@nestjs/common';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { ApproverNominationsController } from '../../approver-grants/approver-nominations.controller';
import { ErrorCode } from '../../common/errors/error-codes';
import { RecentReauthGuard } from '../recent-reauth.guard';
import { elevationPurposeFor } from './elevation-purpose-routes';
import { PurposeElevationVerifier } from './purpose-elevation.helper';
import { SessionElevationStore } from './session-elevation.store';
import type { ElevationPurpose } from './session-elevation.policy';

jest.mock('../bff-request-intake.guard', () => ({
  hasValidatedBffPrincipal: (req: { __bff?: boolean }) => req.__bff === true,
}));

const T0 = Date.UTC(2026, 11, 23, 9, 0, 0);
const WRITES = ['name', 'withdraw'] as const;

function elevationRows() {
  const rows: Array<Record<string, unknown>> = [];
  const matches = (
    row: Record<string, unknown>,
    where: Record<string, unknown>,
  ) => Object.entries(where).every(([k, v]) => row[k] === v);
  const tx = {
    session_elevations: {
      updateMany: jest.fn(async () => ({ count: 0 })),
      create: jest.fn(async ({ data }: { data: Record<string, unknown> }) => {
        rows.push({ revoked_at: null, ...data });
        return data;
      }),
      findFirst: jest.fn(
        async ({ where }: { where: Record<string, unknown> }) =>
          [...rows].reverse().find((row) => matches(row, where)) ?? null,
      ),
    },
  };
  return {
    ...tx,
    $transaction: jest.fn(async (cb: (t: typeof tx) => unknown) => cb(tx)),
  };
}

function browserSession() {
  const store = new SessionElevationStore(elevationRows() as never);
  const session = {
    userId: 'u1',
    tenantId: 't1',
    sessionId: 's1',
    generation: 1,
  };
  const guard = new RecentReauthGuard(
    {} as never,
    {
      context: {
        policy: { sessionHandle: () => 'handle-1' },
        store: { load: async () => ({ binding: session }) },
        crypto: { digestHandle: () => 'digest-1' },
      },
      purposeElevation: new PurposeElevationVerifier({
        bindings: {
          active: async () => [{ providerFactorId: 'f1', factorVersion: 1 }],
        } as never,
        elevations: store,
        now: () => T0 + 1_000,
      }),
    } as never,
  );
  const grant = (purpose: ElevationPurpose) =>
    store.grant(
      {
        tenantId: 't1',
        userId: 'u1',
        sessionId: 's1',
        sessionGeneration: 1,
      },
      purpose,
      { id: 'f1', version: 1 },
      'PASSWORD_TOTP',
      T0,
    );
  return { guard, grant };
}

function call(handler: string): ExecutionContext {
  const request = {
    __bff: true,
    user: { userId: 'u1', sub: 'u1', tenant_id: 't1', sessionId: 's1' },
  };
  return {
    getType: () => 'http',
    getClass: () => ApproverNominationsController,
    getHandler: () => ({ name: handler }),
    switchToHttp: () => ({ getRequest: () => request }),
  } as unknown as ExecutionContext;
}

describe('naming approvers needs a ROLE_GRANT elevation on a browser session', () => {
  it('maps exactly the step-up handlers of the controller', () => {
    const proto = ApproverNominationsController.prototype as unknown as Record<
      string,
      object
    >;
    const stepUp = Object.getOwnPropertyNames(proto).filter((name) => {
      const guards: unknown[] =
        Reflect.getMetadata(GUARDS_METADATA, proto[name]) ?? [];
      return guards.includes(RecentReauthGuard);
    });
    expect(stepUp).toEqual([...WRITES]);
    expect(
      stepUp.map((name) =>
        elevationPurposeFor(ApproverNominationsController.name, name),
      ),
    ).toEqual(['ROLE_GRANT', 'ROLE_GRANT']);
    expect(
      elevationPurposeFor(ApproverNominationsController.name, 'list'),
    ).toBeNull();
  });

  it.each(WRITES)(
    '%s is refused without an elevation and admitted with one',
    async (handler) => {
      const { guard, grant } = browserSession();
      await expect(guard.canActivate(call(handler))).rejects.toMatchObject({
        code: ErrorCode.AUTH_ELEVATION_REQUIRED,
      });
      await grant('ROLE_GRANT');
      await expect(guard.canActivate(call(handler))).resolves.toBe(true);
    },
  );
});
