import { auditFactsFake } from '../audit/integrity/testing/audit-facts.spec-helper';
import type { ExecutionContext } from '@nestjs/common';
import { unconfirmedAcceptTransaction } from './identity-confirmed-email.spec-helper';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { ErrorCode } from '../common/errors/error-codes';
import { RecentReauthGuard } from '../auth/recent-reauth.guard';
import { SchoolCapabilityGuard } from '../auth/role-grants/school-capability.guard';
import { elevationPurposeFor } from '../auth/web-credentials/elevation-purpose-routes';
import { PurposeElevationVerifier } from '../auth/web-credentials/purpose-elevation.helper';
import { SessionElevationStore } from '../auth/web-credentials/session-elevation.store';
import type { ElevationPurpose } from '../auth/web-credentials/session-elevation.policy';
import { EMPTY_RELEASE_ADMISSION } from '../release-authority/staging-boot-policy.loader';
import { IdentityInvitationsController } from './identity-invitations.controller';
import {
  InvitationIssueGate,
  InvitationRevokeGate,
} from './identity-invitation-gates.guard';
import {
  IDENTITY_CEREMONY_ENV,
  invitationExpiresAt,
  parseIdentityCeremonyConfig,
  requireIdentityCeremonyConfig,
} from './identity-ceremony.config';
import {
  acceptIdentityInvitation,
  type InvitationAcceptSession,
} from './identity-invitation-accept.helper';
import {
  INVITATION_REFUSAL_REASONS,
  type InvitationRefusalReason,
} from './identity-invitation-refusal.helper';
import { digestInvitationContact } from './identity-invitation-token.helper';
import type { InvitationPolicyPorts } from './identity-invitation.ports';
import {
  GLOBAL_CRITERIA,
  type IdentityRequirementId,
} from './identity-requirement-gate';

/**
 * Feature 21 row proofs for FR-025 (fresh purpose-bound step-up before an
 * invitation is issued or revoked; ceremony lifetimes from validated config)
 * and FR-026 (one indistinguishable refusal for every invitee-observable
 * reason). The real guards, elevation verifier/store, config module and
 * acceptance helper decide; only Prisma rows and ports are doubles.
 */
jest.setTimeout(120_000);

jest.mock('../auth/bff-request-intake.guard', () => ({
  hasValidatedBffPrincipal: (req: { __bff?: boolean }) => req.__bff === true,
}));
jest.mock('../auth/session-reauth-proof.helper', () => ({
  REAUTH_FRESHNESS_WINDOW_MS: 300000,
  findRecentSessionReauthProof: jest.fn(() => Promise.resolve(null)),
}));

const T0 = Date.UTC(2026, 10, 20, 9, 0, 0);
const MINUTE = 60_000;
const SCOPE = {
  tenantId: 't1',
  userId: 'u1',
  sessionId: 's1',
  sessionGeneration: 2,
};

function elevationDb() {
  const rows: Array<Record<string, unknown>> = [];
  const matches = (r: Record<string, unknown>, w: Record<string, unknown>) =>
    Object.entries(w).every(([k, v]) => r[k] === v);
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
        for (const r of rows) {
          if (matches(r, where)) {
            Object.assign(r, data);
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
        [...rows].reverse().find((r) => matches(r, where)) ?? null,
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
  const runtime = {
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
  return { runtime: runtime as never, grant };
}

type Handler = 'issue' | 'revoke';

function httpContext(handler: Handler, bff: boolean) {
  const request = {
    __bff: bff,
    user: { userId: 'u1', sub: 'u1', tenant_id: 't1', sessionId: 's1' },
    organizationScope: { tenantWide: false, organizationIds: ['org-1'] },
  };
  const context: ExecutionContext = Object.assign(
    Object.create(null) as ExecutionContext,
    {
      getType: () => 'http',
      getClass: () => IdentityInvitationsController,
      getHandler: () => ({ name: handler }),
      switchToHttp: () => ({ getRequest: () => request }),
    },
  );
  return { request, context };
}

/**
 * A staging-style admission of the issue row with every global cell
 * discharged, so the release gate passes and the step-up guard is what is
 * under test. EMPTY_RELEASE_ADMISSION (the default) refuses the route.
 */
const ADMITTED = {
  ...EMPTY_RELEASE_ADMISSION,
  admitted: new Set<IdentityRequirementId>(['BP-INVITATION-ISSUE-001']),
  cellOverrides: {
    'BP-INVITATION-ISSUE-001': Object.fromEntries(
      GLOBAL_CRITERIA.map((c) => [c, 'APPLIES']),
    ),
  },
};

/**
 * Run the route's guards in their declared order, then the handler, the way
 * the Nest pipeline does. SchoolCapabilityGuard is stood in by an allow
 * (its own proofs live with the role-grant module); the release gate and the
 * step-up guard are the real classes.
 */
async function dispatch(
  handler: Handler,
  stepUp: RecentReauthGuard,
  bff = true,
) {
  const issued: unknown[] = [];
  const service = {
    issue: jest.fn((...args: unknown[]) => {
      issued.push(args);
      return Promise.resolve({ id: 'inv-1' });
    }),
    revoke: jest.fn((...args: unknown[]) => {
      issued.push(args);
      return Promise.resolve({ id: 'inv-1' });
    }),
  };
  const controller = new IdentityInvitationsController(
    service as never,
    ADMITTED as never,
  );
  const { request, context } = httpContext(handler, bff);
  const guards = Reflect.getMetadata(
    GUARDS_METADATA,
    IdentityInvitationsController.prototype[handler],
  ) as unknown[];
  try {
    for (const guard of guards) {
      if (guard === InvitationIssueGate) {
        new InvitationIssueGate(ADMITTED as never).canActivate(context);
      } else if (guard === InvitationRevokeGate) {
        new InvitationRevokeGate(ADMITTED as never).canActivate(context);
      } else if (guard === SchoolCapabilityGuard) {
        continue;
      } else if (guard === RecentReauthGuard) {
        await stepUp.canActivate(context);
      } else {
        throw new Error('unexpected guard on the invitation route');
      }
    }
    if (handler === 'issue') {
      await controller.issue({ purpose: 'staff' } as never, request as never);
    } else {
      await controller.revoke(
        '11111111-1111-4111-8111-111111111111',
        {} as never,
        request as never,
      );
    }
    return { outcome: 'ALLOWED', effects: issued.length };
  } catch (error) {
    const e = error as { code?: string; getResponse?: () => unknown };
    const code =
      e.code ??
      (e.getResponse?.() as { code?: string } | undefined)?.code ??
      (error as Error).name;
    return { outcome: code, effects: issued.length };
  }
}

describe('FR-025 issuing or revoking an invitation requires a fresh purpose-bound step-up', () => {
  it('FR-025: both authority-changing routes end their guard chain with the step-up guard bound to the ROLE_GRANT purpose; acceptance is not a step-up route', () => {
    for (const handler of ['issue', 'revoke'] as const) {
      const guards = Reflect.getMetadata(
        GUARDS_METADATA,
        IdentityInvitationsController.prototype[handler],
      ) as unknown[];
      expect(guards[guards.length - 1]).toBe(RecentReauthGuard);
      expect(guards).toContain(SchoolCapabilityGuard);
      expect(
        elevationPurposeFor('IdentityInvitationsController', handler),
      ).toBe('ROLE_GRANT');
    }
    expect(
      elevationPurposeFor('IdentityInvitationsController', 'accept'),
    ).toBeNull();
    // Without release admission the route is refused before the step-up.
    expect(() =>
      new InvitationIssueGate(EMPTY_RELEASE_ADMISSION).canActivate(
        httpContext('issue', true).context,
      ),
    ).toThrow(
      expect.objectContaining({ code: ErrorCode.RELEASE_OPERATION_DISABLED }),
    );
  });

  it('FR-025: a missing, differently-purposed or stale (over 15 minutes) step-up is refused before any invitation is issued or revoked', async () => {
    for (const handler of ['issue', 'revoke'] as const) {
      const none = ceremonies(T0 + MINUTE);
      expect(
        await dispatch(
          handler,
          new RecentReauthGuard({} as never, none.runtime),
        ),
      ).toEqual({ outcome: ErrorCode.AUTH_ELEVATION_REQUIRED, effects: 0 });

      const other = ceremonies(T0 + MINUTE);
      await other.grant('FACTOR_CHANGE');
      expect(
        await dispatch(
          handler,
          new RecentReauthGuard({} as never, other.runtime),
        ),
      ).toEqual({ outcome: ErrorCode.AUTH_ELEVATION_REQUIRED, effects: 0 });

      const stale = ceremonies(T0 + 16 * MINUTE);
      await stale.grant('ROLE_GRANT');
      expect(
        await dispatch(
          handler,
          new RecentReauthGuard({} as never, stale.runtime),
        ),
      ).toEqual({ outcome: ErrorCode.AUTH_ELEVATION_REQUIRED, effects: 0 });

      // No runtime: the BFF channel never falls back to a purpose-free proof.
      expect(
        await dispatch(handler, new RecentReauthGuard({} as never, null)),
      ).toEqual({ outcome: ErrorCode.AUTH_ELEVATION_REQUIRED, effects: 0 });

      // Bearer channel with no fresh session proof: refused, no effect.
      const bearer = await dispatch(
        handler,
        new RecentReauthGuard({} as never, null),
        false,
      );
      expect(bearer.effects).toBe(0);
      expect(bearer.outcome).not.toBe('ALLOWED');

      const fresh = ceremonies(T0 + 14 * MINUTE);
      await fresh.grant('ROLE_GRANT');
      expect(
        await dispatch(
          handler,
          new RecentReauthGuard({} as never, fresh.runtime),
        ),
      ).toEqual({ outcome: 'ALLOWED', effects: 1 });
    }
  });

  it('FR-025: ceremony lifetimes and budgets come only from validated configuration; a missing value or a setup link outliving the invitation is refused', () => {
    const env: Record<string, string> = {
      BFF_INVITATION_EXPIRY_SECONDS: '7200',
      BFF_SETUP_LINK_SECONDS: '3600',
      BFF_CEREMONY_ISSUE_LIMIT: '2',
      BFF_CEREMONY_ISSUE_WINDOW_SECONDS: '600',
      BFF_CEREMONY_CLAIM_ATTEMPTS: '2',
      BFF_VERIFICATION_LIMIT: '5',
      BFF_VERIFICATION_WINDOW_SECONDS: '1200',
    };
    const config = parseIdentityCeremonyConfig(env);
    // Non-reviewed values echo back exactly: nothing is a code constant.
    expect(config).toEqual({
      invitationExpirySeconds: 7200,
      setupLinkSeconds: 3600,
      ceremonyIssueLimit: 2,
      ceremonyIssueWindowSeconds: 600,
      ceremonyClaimAttempts: 2,
      verificationLimit: 5,
      verificationWindowSeconds: 1200,
    });
    expect(invitationExpiresAt(new Date(T0), config).getTime()).toBe(
      T0 + 7200 * 1000,
    );
    for (const name of Object.values(IDENTITY_CEREMONY_ENV)) {
      const missing = { ...env };
      delete missing[name];
      expect(() => requireIdentityCeremonyConfig(missing)).toThrow(
        expect.objectContaining({
          code: ErrorCode.IDENTITY_CONFIG_UNAVAILABLE,
        }),
      );
    }
    expect(() =>
      requireIdentityCeremonyConfig({ ...env, BFF_SETUP_LINK_SECONDS: '7201' }),
    ).toThrow(
      expect.objectContaining({ code: ErrorCode.IDENTITY_CONFIG_UNAVAILABLE }),
    );
  });
});

const TOKEN = 'b'.repeat(64);
const INTENT = '55555555-5555-4555-8555-555555555555';
const NOW = new Date('2026-11-20T12:00:00.000Z');
const EMAIL = 'invitee@example.org';
const FLOOR_MS = 10;
const SAMPLES_PER_REASON = 100;
const P95_BOUND_MS = 50;

const savedEnv = { ...process.env };
beforeAll(() => {
  process.env.ENCRYPTION_KEY = 'f21-row-proof-fixture-'.padEnd(64, 'x');
});
afterAll(() => {
  process.env = { ...savedEnv };
});

function pendingRow(over: Record<string, unknown> = {}) {
  return {
    id: 'inv-1',
    tenant_id: 't-1',
    organization_id: 'org-1',
    state: 'pending',
    expires_at: new Date(NOW.getTime() + 3_600_000),
    issued_by: 'inviter-1',
    intended_contact_digest: digestInvitationContact(EMAIL),
    capability_ceiling_ref: 'ceiling.staff',
    purpose: 'staff',
    relationship_id: null,
    consumed_by_subject: null,
    version: 1,
    ...over,
  };
}

const session: InvitationAcceptSession = {
  subjectId: 's-1',
  tenantId: 't-1',
  verifiedEmail: EMAIL,
  now: NOW,
};

function scenario(reason: InvitationRefusalReason): {
  row: Record<string, unknown> | null;
  session: InvitationAcceptSession;
  ceiling: boolean;
} {
  switch (reason) {
    case 'expired':
      return { row: pendingRow({ expires_at: NOW }), session, ceiling: true };
    case 'revoked':
      return { row: pendingRow({ state: 'revoked' }), session, ceiling: true };
    case 'consumed':
      return {
        row: pendingRow({ state: 'consumed', consumed_by_subject: 's-9' }),
        session,
        ceiling: true,
      };
    case 'replayed':
      return {
        row: pendingRow({ state: 'consumed', consumed_by_subject: 's-1' }),
        session,
        ceiling: true,
      };
    case 'wrong_subject':
      return {
        row: pendingRow(),
        session: { ...session, verifiedEmail: 'someone@example.org' },
        ceiling: true,
      };
    case 'wrong_tenant':
      return {
        row: pendingRow(),
        session: { ...session, tenantId: 't-2' },
        ceiling: true,
      };
    case 'inviter_narrowed':
      return { row: pendingRow(), session, ceiling: false };
    case 'unconfirmed_contact':
      // AUTH-004: refused inside the accept transaction (provider fact).
      return { row: pendingRow(), session, ceiling: true };
    case 'unknown_token':
      return { row: null, session, ceiling: true };
  }
}

function deps(reason: InvitationRefusalReason) {
  const s = scenario(reason);
  const audits: Array<Record<string, unknown>> = [];
  const prisma = {
    identity_invitations: { findUnique: jest.fn(() => Promise.resolve(s.row)) },
    ...auditFactsFake(),
    audit_logs: {
      create: jest.fn(({ data }: { data: Record<string, unknown> }) => {
        audits.push(data);
        return Promise.resolve({});
      }),
    },
    $transaction:
      reason === 'unconfirmed_contact'
        ? unconfirmedAcceptTransaction()
        : jest.fn(() =>
            Promise.reject(new Error('a refusal must not open a transaction')),
          ),
  };
  const ports: InvitationPolicyPorts = {
    withinInviterCeiling: () => Promise.resolve(s.ceiling),
    separationOfDutyClear: () => Promise.resolve(true),
    deliver: () => Promise.resolve('sent'),
    grantOnAcceptance: () => Promise.resolve('grant-1'),
  };
  return {
    s,
    audits,
    prisma,
    deps: { prisma: prisma as never, ports, refusalFloorMs: FLOOR_MS },
  };
}

async function outward(reason: InvitationRefusalReason) {
  const d = deps(reason);
  const started = performance.now();
  try {
    await acceptIdentityInvitation(d.deps, d.s.session, {
      intent_id: INTENT,
      token: TOKEN,
    });
    return { text: 'ACCEPTED', ms: performance.now() - started, d };
  } catch (error) {
    const e = error as { getStatus(): number; getResponse(): unknown };
    return {
      text: `${e.getStatus()} ${JSON.stringify(e.getResponse())}`,
      ms: performance.now() - started,
      d,
    };
  }
}

function p95(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.ceil(0.95 * sorted.length) - 1];
}

describe('FR-026 every invitee-observable refusal is one indistinguishable answer', () => {
  it('FR-026: all nine refusal reasons return the same status, body shape and registered public code, with no reason, tenant or email in the body', async () => {
    const answers = new Set<string>();
    for (const reason of INVITATION_REFUSAL_REASONS) {
      const result = await outward(reason);
      expect(result.text).not.toBe('ACCEPTED');
      answers.add(result.text);
      expect(result.text).not.toContain(reason);
      expect(result.text).not.toContain('t-1');
      expect(result.text).not.toContain(EMAIL);
      // Only the provider-confirmation refusal is decided inside the
      // transaction (AUTH-004); every other reason is decided before one.
      if (reason !== 'unconfirmed_contact') {
        expect(result.d.prisma.$transaction).not.toHaveBeenCalled();
      } else {
        expect(result.d.prisma.$transaction).toHaveBeenCalledTimes(1);
      }
    }
    expect(answers.size).toBe(1);
    const [only] = [...answers];
    expect(only.startsWith('409 ')).toBe(true);
    expect(JSON.parse(only.slice(4))).toEqual({
      code: ErrorCode.IDENTITY_INVITATION_REFUSED,
      message: expect.any(String),
      details: null,
    });
  });

  it('FR-026: the reason class is recorded only in the internal redacted audit label', async () => {
    expect(Array.from(INVITATION_REFUSAL_REASONS).length).toBeGreaterThan(0);
    for (const reason of INVITATION_REFUSAL_REASONS) {
      const { d } = await outward(reason);
      if (reason === 'unknown_token') {
        // No tenant is known, so no tenant-scoped fact exists.
        expect(d.audits).toEqual([]);
        continue;
      }
      expect(d.audits).toHaveLength(1);
      expect(d.audits[0]).toMatchObject({
        action: 'identity.invitation.refused',
        resource_type: `identity.invitation.refused:${reason}`,
        status: 'refused',
        changes: { reason_class: reason },
      });
      expect(JSON.stringify(d.audits[0])).not.toContain(EMAIL);
      expect(JSON.stringify(d.audits[0])).not.toContain(TOKEN);
    }
  });

  it('FR-026: an audit failure does not turn the generic refusal into a distinguishable error', async () => {
    const d = deps('expired');
    d.prisma.audit_logs.create.mockImplementation(() =>
      Promise.reject(new Error('audit down')),
    );
    await expect(
      acceptIdentityInvitation(d.deps, d.s.session, {
        intent_id: INTENT,
        token: TOKEN,
      }),
    ).rejects.toMatchObject({ code: ErrorCode.IDENTITY_INVITATION_REFUSED });
  });

  it('FR-026: response timing is not distinguishable by reason (p95 of 100 samples per reason differs by under 50 ms) and no refusal returns before the floor', async () => {
    const p95s: number[] = [];
    for (const reason of INVITATION_REFUSAL_REASONS) {
      const samples: number[] = [];
      for (let i = 0; i < SAMPLES_PER_REASON; i += 1) {
        const { ms } = await outward(reason);
        samples.push(ms);
      }
      expect(Math.min(...samples)).toBeGreaterThanOrEqual(FLOOR_MS - 1);
      p95s.push(p95(samples));
    }
    expect(Math.max(...p95s) - Math.min(...p95s)).toBeLessThan(P95_BOUND_MS);
  });
});
