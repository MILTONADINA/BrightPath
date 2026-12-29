/**
 * INV-TENANCY-099: the browser session the BFF rows use, and the recent
 * re-authentication and second-factor checks of the step-up routes. V1 serves
 * user operations on the BFF_SESSION channel only, so that is the channel run.
 */
import { createHash } from 'node:crypto';
import type { Type } from '@nestjs/common';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { attachSnapshot } from '../../auth-ceremonies/authorization-snapshot.helper';
import { BffHttpPolicy } from '../../auth/bff-http-policy.helper';
import { BffRequestIntakeGuard } from '../../auth/bff-request-intake.guard';
import { BffSessionAuthenticator } from '../../auth/bff-session-authenticator';
import { BffSessionCrypto } from '../../auth/bff-session-crypto.helper';
import type { BffSessionMaterial } from '../../auth/bff-session.store';
import { MFA_PROOF_MODE_KEY } from '../../auth/mfa-proof.decorator';
import { MfaPolicyGuard } from '../../auth/mfa-policy.guard';
import { RecentReauthGuard } from '../../auth/recent-reauth.guard';
import type { RequestAuthorizationSnapshot } from '../../auth/request-authorization-snapshot.helper';
import { matches, table } from '../../auth/role-grants/role-grants.spec-helper';
import { MfaBindingStore } from '../../auth/web-ceremonies/mfa-binding.store';
import type { LivePrincipal } from '../../auth/web-ceremonies/ceremony-session.helper';
import { WEB_CEREMONIES_RUNTIME } from '../../auth/web-ceremonies/web-ceremonies.runtime';
import { elevationPurposeFor } from '../../auth/web-credentials/elevation-purpose-routes';
import { invitationElevationRoute } from '../../auth/web-credentials/invitation-elevation.helper';
import { PurposeElevationVerifier } from '../../auth/web-credentials/purpose-elevation.helper';
import { PLATFORM_ELEVATION_PURPOSES } from '../../auth/web-credentials/session-elevation.policy';
import { SessionElevationStore } from '../../auth/web-credentials/session-elevation.store';
import {
  PRINCIPAL_A1,
  TENANT_A,
} from '../../tenancy-lifecycle/testing/two-tenant.fixture';
import { asPrisma } from '../testing/prisma-double.spec-helper';
import {
  routeContext,
  type CompiledRoute,
} from '../testing/app-module-routes.spec-helper';
import {
  fromModule,
  outcome,
  reflector,
  requireGuard,
  same,
  SESSION_ID,
  type Extra,
  type Prover,
} from './G3.3.row-kit.spec-helper';

const ORIGIN = 'https://portal.matrix.example';

/** One live BFF session of the principal; `request` passes the real intake. */
export function bffSession(tenantId: string | null, actorSub?: string) {
  const crypto = new BffSessionCrypto('v1', [
    {
      id: 'v1',
      handleKey: Buffer.alloc(32, 1),
      encryptionKey: Buffer.alloc(32, 2),
    },
  ]);
  const { handle } = crypto.createHandle();
  const policy = new BffHttpPolicy(ORIGIN, 3600, crypto);
  const material: BffSessionMaterial = {
    binding: {
      sessionId: SESSION_ID,
      userId: PRINCIPAL_A1,
      tenantId,
      scope: tenantId ? 'tenant' : 'identity',
      generation: 1,
    },
    credentials: { accessToken: 'fixture', refreshToken: 'fixture' },
    idleExpiresAt: new Date(Date.now() + 3600_000),
    absoluteExpiresAt: new Date(Date.now() + 3600_000),
  };
  const store = { load: () => Promise.resolve(material) };
  const principal = (): LivePrincipal => ({
    sub: PRINCIPAL_A1,
    userId: PRINCIPAL_A1,
    email: 'principal@matrix.example',
    role: 'authenticated',
    tenant_id: tenantId,
    tenant_lifecycle: undefined,
    mustChangePassword: false,
    sessionId: SESSION_ID,
    iat: undefined,
    exp: undefined,
    amr: undefined,
    appMetadata: {},
    userMetadata: {},
    actorSub,
    impersonationSessionId: actorSub ? 'imp-1' : undefined,
  });
  const intake = new BffRequestIntakeGuard(
    policy,
    new BffSessionAuthenticator(store, {
      validateProviderAccessToken: () => Promise.resolve(principal()),
    }),
  );
  return {
    context: { policy, store, crypto },
    request: async (route: CompiledRoute, extra: Extra = {}) => {
      const headers = {
        cookie: `__Host-bp_session=${handle}`,
        origin: ORIGIN,
        'sec-fetch-site': 'same-origin',
        'sec-fetch-mode': 'cors',
        'sec-fetch-dest': 'empty',
        'x-bp-csrf': policy.csrfToken(handle),
      };
      const req = {
        method: route.binding.split(' ')[0],
        headers,
        rawHeaders: Object.entries(headers).flat(),
        body: {},
        query: {},
        params: {},
        ...extra,
      };
      await intake.canActivate(
        new ExecutionContextHost(
          [req, { set: () => undefined }],
          route.controller as Type<unknown>,
          route.handler,
        ),
      );
      return req;
    },
  };
}

const INTENT = '00000000-0000-4000-8000-0000000000ab';
const INVITE = {
  intent_id: INTENT,
  leaf_school_id: '00000000-0000-4000-8000-0000000000cd',
  contact_email: 'first.admin@matrix.example',
};
const digest = (value: unknown) =>
  `sha256:${createHash('sha256').update(JSON.stringify(value)).digest('hex')}`;

/** The real RecentReauthGuard: only a live elevation of this session admits. */
const recentReauth = async (route: CompiledRoute) => {
  requireGuard(route, RecentReauthGuard);
  const names = [route.controller.name, route.handler.name] as const;
  const purpose = elevationPurposeFor(...names);
  if (!purpose) throw new Error(`${route.binding}: no elevation purpose`);
  const tenantId = PLATFORM_ELEVATION_PURPOSES.includes(purpose)
    ? null
    : TENANT_A;
  const invitation = invitationElevationRoute(...names);
  const session = bffSession(tenantId);
  const operation = 'identity.platform_administrator.invitation_issue';
  const proof = (over: Record<string, unknown> = {}) => ({
    tenant_id: tenantId,
    user_id: PRINCIPAL_A1,
    session_id: SESSION_ID,
    session_generation: 1,
    purpose,
    factor_id: 'factor',
    factor_version: 1,
    granted_at: new Date(Date.now() - 1000),
    expires_at: new Date(Date.now() + 60_000),
    revoked_at: null,
    consumed_at: null,
    bound_idempotency_key: invitation ? digest([operation, INTENT]) : null,
    bound_evidence_digest: invitation
      ? digest({ operation, tenant_id: TENANT_A, ...INVITE })
      : null,
    ...over,
  });
  const decide = async (rows: Record<string, unknown>[], spends = 1) => {
    const elevations = table(rows, []);
    const db = asPrisma({
      mfa_factor_bindings: table(
        [
          {
            user_id: PRINCIPAL_A1,
            status: 'ACTIVE',
            provider_factor_id: 'factor',
            factor_version: 1,
          },
        ],
        [],
      ),
      session_elevations: {
        ...elevations,
        updateMany: (args: {
          where: Record<string, unknown>;
          data: Record<string, unknown>;
        }) => {
          const hits = rows.filter((r) => matches(r, args.where));
          hits.forEach((r) => Object.assign(r, args.data));
          return Promise.resolve({ count: hits.length });
        },
      },
    });
    const store = new SessionElevationStore(db);
    const guard = await fromModule(RecentReauthGuard, db, [
      {
        provide: WEB_CEREMONIES_RUNTIME,
        useValue: {
          context: session.context,
          purposeElevation: new PurposeElevationVerifier({
            bindings: new MfaBindingStore(db),
            elevations: store,
            consumeInvitation: store.consumeInvitation.bind(store),
            platformOperator: () => Promise.resolve(true),
          }),
        },
      },
    ]);
    let answer = '';
    for (let spend = 0; spend < spends; spend += 1) {
      const req = await session.request(
        route,
        invitation
          ? { body: { ...INVITE }, params: { tenantId: TENANT_A } }
          : {},
      );
      answer = await outcome(() => guard.canActivate(routeContext(route, req)));
    }
    return answer;
  };
  const refused = '403 AUTH.ELEVATION.REQUIRED';
  const actual: Record<string, string> = {
    fresh: await decide([proof()]),
    none: await decide([]),
    stale: await decide([
      proof({
        granted_at: new Date(Date.now() - 3600_000),
        expires_at: new Date(Date.now() - 1000),
      }),
    ]),
    otherSession: await decide([proof({ session_id: 'another-session' })]),
    rotatedSession: await decide([proof({ session_generation: 0 })]),
    otherPurpose: await decide([proof({ purpose: 'ANOTHER_PURPOSE' })]),
  };
  const refusals = [
    'none',
    'stale',
    'otherSession',
    'rotatedSession',
    'otherPurpose',
  ];
  if (invitation) {
    actual.spentTwice = await decide([proof()], 2);
    refusals.push('spentTwice');
  }
  return { actual, expected: { fresh: 'ADMIT', ...same(refusals, refused) } };
};

function mfaSnapshot(proven: boolean): RequestAuthorizationSnapshot {
  return {
    kind: 'request',
    subjectId: PRINCIPAL_A1,
    tenantId: null,
    leafSchoolId: null,
    userActive: true,
    tenantActive: false,
    subscriptionActive: false,
    assurance: proven ? 'aal2' : 'aal1',
    revoked: false,
    capabilities: new Set<string>(),
    takenAt: new Date().toISOString(),
    sessionId: SESSION_ID,
    profile: {
      found: true,
      status: 'active',
      tenantId: null,
      organizationId: null,
      mustChangePassword: false,
      updatedAtMs: null,
    },
    principalTenantId: null,
    tenantState: null,
    roleRows: [],
    mfa: {
      requireMfa: false,
      factor: proven
        ? { id: 'factor', version: 1, verifiedAtMs: Date.now() }
        : null,
      sessionProven: proven,
      hasVerifiedFactor: proven,
    },
    sessionRevoked: false,
  };
}

/**
 * The step-up checks a route declares: recent re-authentication, and the
 * global MfaPolicyGuard where the route carries @RequireMfaProof.
 */
export const proveStepUp: Prover = async (route) => {
  const result = await recentReauth(route);
  const mode = reflector.getAllAndOverride<string>(MFA_PROOF_MODE_KEY, [
    route.handler,
    route.controller,
  ]);
  if (mode === undefined) return result;
  const decide = async (proven: boolean) => {
    const guard = await fromModule(MfaPolicyGuard, {});
    const req = { user: { sub: PRINCIPAL_A1 }, params: {}, headers: {} };
    attachSnapshot(req, mfaSnapshot(proven));
    return outcome(() => guard.canActivate(routeContext(route, req)));
  };
  return {
    actual: {
      ...result.actual,
      secondFactor: await decide(true),
      noSecondFactor: await decide(false),
    },
    expected: {
      ...result.expected,
      secondFactor: 'ADMIT',
      noSecondFactor: '403',
    },
  };
};
