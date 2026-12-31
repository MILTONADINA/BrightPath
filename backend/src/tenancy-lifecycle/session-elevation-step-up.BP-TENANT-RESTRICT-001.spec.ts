/**
 * Feature 36 "Step-up for tenant lifecycle" (LB-06-F08): "Provision, activate,
 * restrict and lift, and every other tenant-lifecycle change, require a
 * purpose-bound step-up (current password plus a fresh TOTP challenge, valid
 * 15 minutes and bound to that one purpose ...); a missing, stale or
 * wrong-purpose elevation fails closed with no effect."
 *
 * Drives the real controllers -> TenancyLifecycleAuthority ->
 * SessionElevationTenancyLifecycleStepUp -> PurposeElevationVerifier ->
 * SessionElevationStore over an in-memory session_elevations table. The
 * service behind each controller is a spy: "no effect" = never called.
 */
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { elevationPurposeFor } from '../auth/web-credentials/elevation-purpose-routes';
import { PurposeElevationVerifier } from '../auth/web-credentials/purpose-elevation.helper';
import { SessionElevationStore } from '../auth/web-credentials/session-elevation.store';
import type { ElevationPurpose } from '../auth/web-credentials/session-elevation.policy';
import {
  TENANCY_LIFECYCLE_STEP_UP,
  TenancyLifecycleAuthority,
  type TenancyLifecycleGrantPort,
} from './tenancy-lifecycle-authority.port';
import { SessionElevationTenancyLifecycleStepUp } from './session-elevation-step-up.adapter';
import { TenancyLifecycleModule } from './tenancy-lifecycle.module';
import { TenantRestrictionController } from './tenant-restriction.controller';
import { TenantSubscriptionTermsController } from './tenant-subscription-terms.controller';

jest.mock('../auth/bff-request-intake.guard', () => ({
  hasValidatedBffPrincipal: (req: { __bff?: boolean }) => req.__bff === true,
}));

const T0 = Date.UTC(2026, 10, 26, 9, 0, 0);
const WINDOW = 15 * 60 * 1000;
const OPERATOR = '22222222-2222-4222-8222-222222222222';
const OTHER_USER = '33333333-3333-4333-8333-333333333333';
const TENANT = '11111111-1111-4111-8111-111111111111';
const RESTRICTION = '44444444-4444-4444-8444-444444444444';
const SESSION = 's-acting';
const GENERATION = 2;

function elevationTable() {
  const rows: Array<Record<string, unknown>> = [];
  const matches = (
    row: Record<string, unknown>,
    where: Record<string, unknown>,
  ) => Object.entries(where).every(([k, v]) => row[k] === v);
  const session_elevations = {
    updateMany: jest.fn(
      async (q: {
        where: Record<string, unknown>;
        data: Record<string, unknown>;
      }) => {
        let count = 0;
        for (const row of rows)
          if (matches(row, q.where)) {
            Object.assign(row, q.data);
            count += 1;
          }
        return { count };
      },
    ),
    create: jest.fn(async (q: { data: Record<string, unknown> }) => {
      rows.push({ revoked_at: null, ...q.data });
      return q.data;
    }),
    findFirst: jest.fn(
      async (q: { where: Record<string, unknown> }) =>
        [...rows].reverse().find((row) => matches(row, q.where)) ?? null,
    ),
  };
  const tx = { session_elevations };
  return {
    ...tx,
    $transaction: async (cb: (t: typeof tx) => unknown) => cb(tx),
  };
}

function world(nowMs = T0 + 60_000) {
  const store = new SessionElevationStore(elevationTable() as never);
  const runtime = {
    context: {
      policy: { sessionHandle: () => 'handle-acting' },
      // The acting BFF session: tenant-less platform operator on SESSION.
      store: {
        load: async () => ({
          binding: {
            userId: OPERATOR,
            tenantId: null,
            sessionId: SESSION,
            generation: GENERATION,
          },
        }),
      },
      crypto: { digestHandle: () => 'digest-acting' },
    },
    purposeElevation: new PurposeElevationVerifier({
      bindings: {
        active: async () => [{ providerFactorId: 'f1', factorVersion: 1 }],
      } as never,
      elevations: store,
      platformOperator: async (userId: string) => userId === OPERATOR,
      now: () => nowMs,
    }),
  };
  const grant = (
    purpose: ElevationPurpose,
    over: Partial<{ userId: string; sessionId: string }> = {},
  ) =>
    store.grant(
      {
        tenantId: null,
        userId: over.userId ?? OPERATOR,
        sessionId: over.sessionId ?? SESSION,
        sessionGeneration: GENERATION,
      },
      purpose,
      { id: 'f1', version: 1 },
      'PASSWORD_TOTP',
      T0,
    );
  const grants: TenancyLifecycleGrantPort = { isGranted: async () => true };
  const authority = new TenancyLifecycleAuthority(
    grants,
    new SessionElevationTenancyLifecycleStepUp(runtime as never),
  );
  const restrictions = {
    restrict: jest.fn(async () => ({ id: RESTRICTION })),
    lift: jest.fn(async () => ({ id: RESTRICTION })),
  };
  const activation = { activate: jest.fn(async () => ({ status: 'active' })) };
  const trials = { start: jest.fn(async () => ({ id: 'trial' })) };
  const restrictCtl = new TenantRestrictionController(
    authority,
    restrictions as never,
  );
  const termsCtl = new TenantSubscriptionTermsController(
    authority,
    activation as never,
    trials as never,
    {} as never,
    { invalidateTenantCache: jest.fn() } as never,
  );
  return {
    grant,
    authority,
    restrictions,
    activation,
    trials,
    restrictCtl,
    termsCtl,
  };
}

/** The acting request as the BFF intake leaves it; nothing client-chosen. */
const actingRequest = (sub = OPERATOR) =>
  ({
    __bff: true,
    user: { sub, userId: OPERATOR, tenant_id: null, role: 'platform_admin' },
    // A client-supplied session or purpose is never read.
    headers: {
      'x-session-id': 'other-session',
      'x-elevation-purpose': 'PLATFORM_TENANT_LIFECYCLE',
    },
    body: { session_id: 'other-session', purpose: 'PLATFORM_TENANT_LIFECYCLE' },
  }) as never;

const restrictDto = {
  kind: 'restrict',
  effective_at: '2026-11-27T00:00:00Z',
  reason: 'Unpaid invoices',
  intent_id: '55555555-5555-4555-8555-555555555555',
} as never;
const liftDto = {
  effective_at: '2026-11-28T00:00:00Z',
  reason: 'Paid',
  intent_id: '66666666-6666-4666-8666-666666666666',
} as never;
const activateDto = {
  offer_id: '77777777-7777-4777-8777-777777777777',
  intent_id: '88888888-8888-4888-8888-888888888888',
} as never;

async function expectStepUpRequired(run: () => Promise<unknown>) {
  let caught: unknown;
  try {
    await run();
  } catch (error) {
    caught = error;
  }
  expect(caught).toBeInstanceOf(DomainException);
  expect((caught as DomainException).code).toBe(
    ErrorCode.LIFECYCLE_STEP_UP_REQUIRED,
  );
}

describe('BP-TENANT-RESTRICT-001 purpose-bound step-up of the acting session (LB-06-F08)', () => {
  it('BP-TENANT-RESTRICT-001 a fresh PLATFORM_TENANT_LIFECYCLE elevation of the acting session admits restrict and lift', async () => {
    const w = world();
    await w.grant('PLATFORM_TENANT_LIFECYCLE');
    await expect(
      w.restrictCtl.restrict(TENANT, restrictDto, actingRequest()),
    ).resolves.toEqual({
      id: RESTRICTION,
    });
    await expect(
      w.restrictCtl.lift(TENANT, RESTRICTION, liftDto, actingRequest()),
    ).resolves.toEqual({ id: RESTRICTION });
    expect(w.restrictions.restrict).toHaveBeenCalledTimes(1);
    expect(w.restrictions.lift).toHaveBeenCalledTimes(1);
  });

  it('BP-TENANT-RESTRICT-001 a missing elevation refuses restrict and lift with no effect', async () => {
    const w = world();
    await expectStepUpRequired(() =>
      w.restrictCtl.restrict(TENANT, restrictDto, actingRequest()),
    );
    await expectStepUpRequired(() =>
      w.restrictCtl.lift(TENANT, RESTRICTION, liftDto, actingRequest()),
    );
    expect(w.restrictions.restrict).not.toHaveBeenCalled();
    expect(w.restrictions.lift).not.toHaveBeenCalled();
  });

  it('BP-TENANT-RESTRICT-001 an expired (15-minute window elapsed) elevation refuses with no effect', async () => {
    const w = world(T0 + WINDOW);
    await w.grant('PLATFORM_TENANT_LIFECYCLE');
    await expectStepUpRequired(() =>
      w.restrictCtl.restrict(TENANT, restrictDto, actingRequest()),
    );
    expect(w.restrictions.restrict).not.toHaveBeenCalled();
  });

  it('BP-TENANT-RESTRICT-001 an elevation for another purpose refuses with no effect', async () => {
    const w = world();
    await w.grant('PLATFORM_ROLE_GRANT');
    await expectStepUpRequired(() =>
      w.restrictCtl.restrict(TENANT, restrictDto, actingRequest()),
    );
    expect(w.restrictions.restrict).not.toHaveBeenCalled();
  });

  it('BP-TENANT-RESTRICT-001 an elevation of another session refuses with no effect', async () => {
    const w = world();
    await w.grant('PLATFORM_TENANT_LIFECYCLE', { sessionId: 'other-session' });
    await expectStepUpRequired(() =>
      w.restrictCtl.restrict(TENANT, restrictDto, actingRequest()),
    );
    expect(w.restrictions.restrict).not.toHaveBeenCalled();
  });

  it('BP-TENANT-RESTRICT-001 an elevation of another user refuses with no effect', async () => {
    const w = world();
    await w.grant('PLATFORM_TENANT_LIFECYCLE', { userId: OTHER_USER });
    await expectStepUpRequired(() =>
      w.restrictCtl.restrict(TENANT, restrictDto, actingRequest()),
    );
    expect(w.restrictions.restrict).not.toHaveBeenCalled();
  });

  it('BP-TENANT-RESTRICT-001 an acting principal other than the session principal refuses with no effect', async () => {
    const w = world();
    await w.grant('PLATFORM_TENANT_LIFECYCLE');
    await expectStepUpRequired(() =>
      w.restrictCtl.restrict(TENANT, restrictDto, actingRequest(OTHER_USER)),
    );
    expect(w.restrictions.restrict).not.toHaveBeenCalled();
  });

  it('BP-TENANT-RESTRICT-001 without the acting request (no session) the step-up is refused', async () => {
    const w = world();
    await w.grant('PLATFORM_TENANT_LIFECYCLE');
    await expectStepUpRequired(() =>
      w.authority.assert(OPERATOR, 'tenant.restrict'),
    );
  });

  it('BP-TENANT-RESTRICT-001 the global BFF guard maps restrict and lift to PLATFORM_TENANT_LIFECYCLE so the portal ceremony can request it', () => {
    expect(elevationPurposeFor('TenantRestrictionController', 'restrict')).toBe(
      'PLATFORM_TENANT_LIFECYCLE',
    );
    expect(elevationPurposeFor('TenantRestrictionController', 'lift')).toBe(
      'PLATFORM_TENANT_LIFECYCLE',
    );
  });

  it('BP-TENANT-RESTRICT-001 the module binds the step-up port to the session-elevation adapter', () => {
    const providers = Reflect.getMetadata(
      'providers',
      TenancyLifecycleModule,
    ) as Array<{
      provide?: unknown;
      useClass?: unknown;
    }>;
    const stepUp = providers.find(
      (p) => p.provide === TENANCY_LIFECYCLE_STEP_UP,
    );
    expect(stepUp?.useClass).toBe(SessionElevationTenancyLifecycleStepUp);
  });
});

describe('BP-SAAS-ACTIVATE-001 purpose-bound step-up of the acting session (LB-06-F08)', () => {
  it('BP-SAAS-ACTIVATE-001 a fresh PLATFORM_TENANT_LIFECYCLE elevation of the acting session admits activation', async () => {
    const w = world();
    await w.grant('PLATFORM_TENANT_LIFECYCLE');
    await expect(
      w.termsCtl.activate(TENANT, activateDto, actingRequest()),
    ).resolves.toEqual({
      status: 'active',
    });
    expect(w.activation.activate).toHaveBeenCalledTimes(1);
  });

  it('BP-SAAS-ACTIVATE-001 missing, expired, other-purpose, other-session and other-user elevations refuse activation with no effect', async () => {
    const cases: Array<{
      now?: number;
      grant?: Parameters<ReturnType<typeof world>['grant']>;
    }> = [
      {},
      { now: T0 + WINDOW, grant: ['PLATFORM_TENANT_LIFECYCLE'] },
      { grant: ['PLATFORM_ROLE_GRANT'] },
      { grant: ['PLATFORM_TENANT_LIFECYCLE', { sessionId: 'other-session' }] },
      { grant: ['PLATFORM_TENANT_LIFECYCLE', { userId: OTHER_USER }] },
    ];
    expect(Array.from(cases).length).toBeGreaterThan(0);
    for (const c of cases) {
      const w = world(c.now);
      if (c.grant) await w.grant(...c.grant);
      await expectStepUpRequired(() =>
        w.termsCtl.activate(TENANT, activateDto, actingRequest()),
      );
      expect(w.activation.activate).not.toHaveBeenCalled();
    }
  });

  // Feature 30 FR-049 gave saas.trial.start this purpose; school.rename has none.
  it('BP-SAAS-ACTIVATE-001 the elevation does not reach an unmapped lifecycle capability', async () => {
    const w = world();
    await w.grant('PLATFORM_TENANT_LIFECYCLE');
    await expectStepUpRequired(() =>
      w.authority.assert(OPERATOR, 'school.rename', actingRequest()),
    );
  });

  it('BP-SAAS-ACTIVATE-001 a trial start on another purpose is refused and never starts', async () => {
    const w = world();
    await w.grant('PLATFORM_ROLE_GRANT');
    await expectStepUpRequired(() =>
      w.termsCtl.startTrial(TENANT, activateDto, actingRequest()),
    );
    expect(w.trials.start).not.toHaveBeenCalled();
  });

  it('BP-SAAS-ACTIVATE-001 the global BFF guard maps activation to PLATFORM_TENANT_LIFECYCLE', () => {
    expect(
      elevationPurposeFor('TenantSubscriptionTermsController', 'activate'),
    ).toBe('PLATFORM_TENANT_LIFECYCLE');
    expect(
      elevationPurposeFor('TenantSubscriptionTermsController', 'startTrial'),
    ).toBe('PLATFORM_TENANT_LIFECYCLE');
  });
});
