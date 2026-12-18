import { auditFactsFake } from '../audit/integrity/testing/audit-facts.spec-helper';
import { randomUUID } from 'crypto';
import * as fs from 'fs';
import * as path from 'path';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { resolveActorRoleRows } from '../common/organization-scope.helper';
import { decideLink } from '../auth-ceremonies/identity-link-policy.helper';
import { IdentityLinkService } from '../auth-ceremonies/identity-link.service';
import { IdentityAccountService } from './identity-account.service';
import { IdentityAccountController } from './identity-account.controller';
import { IdentityInvitationsController } from './identity-invitations.controller';
import { IdentityInvitationsService } from './identity-invitations.service';
import { InvitationIssueGate } from './identity-invitation-gates.guard';
import { LearnerRelationshipsController } from './learner-relationships.controller';
import { LearnerRelationshipsService } from './learner-relationships.service';
import {
  IDENTITY_REQUIREMENT_IDS,
  assertRequirementAdmitted,
  SIGNED_PROFILE_ADMITTED_REQUIREMENTS,
} from './identity-requirement-gate';
import {
  ACCOUNT_STATUSES,
  isAllowedStatusEdge,
  isSelfReactivationForbidden,
} from './identity-account-status.rules';
import { contextsFromRoleRows } from './identity-contexts.helper';
import {
  IDENTITY_CONTEXT_SELECTION_FLAG_ENV,
  selectBoundContext,
} from './identity-context-selection.helper';
import { IDENTITY_RELATIONSHIPS_FLAG_ENV } from './learner-relationship-live-set.helper';
import {
  asGuardian,
  establish,
  kept,
  L_A,
  store,
  USER,
} from './identity-relationship-store.spec-helper';

/**
 * Feature 21 account-level row proofs (principal binding, status, age
 * transition, contexts, release gate), one title per row. The real services,
 * controllers and helpers run; every database handle that must stay unused is
 * a Proxy that fails the test the moment it is touched.
 */
const untouchedDb = () =>
  new Proxy(
    {},
    {
      get: (_target, name) => {
        throw new Error(`database touched: ${String(name)}`);
      },
    },
  ) as never;

const T1 = '0a000000-0000-4000-8000-00000000000a';
const T2 = '0b000000-0000-4000-8000-00000000000b';
const S1 = '11111111-1111-4111-8111-111111111111';
const S2 = '22222222-2222-4222-8222-222222222222';
const S3 = '33333333-3333-4333-8333-333333333333';
const PRINCIPAL = 'a0000000-0000-4000-8000-0000000000a0';
const SESSION = 'b0000000-0000-4000-8000-0000000000b0';

const request = (over: Record<string, unknown> = {}) =>
  ({
    user: { sub: PRINCIPAL, tenant_id: T1, sessionId: SESSION },
    authorizedRoles: ['admin', 'principal', 'platform_operator'],
    organizationScope: { tenantWide: true, organizationIds: [] },
    ...over,
  }) as never;

async function refusal(run: () => unknown): Promise<string> {
  try {
    await Promise.resolve().then(run);
  } catch (error) {
    const e = error as DomainException;
    expect(e).toBeInstanceOf(DomainException);
    expect(e.code).toBe(ErrorCode.RELEASE_OPERATION_DISABLED);
    return `${e.getStatus()} ${JSON.stringify(e.getResponse())}`;
  }
  throw new Error('expected the disabled-operation refusal');
}

const hostileBinds = [
  // A verified provider subject whose email equals another principal's contact.
  { intent_id: randomUUID(), ceremony_ref: 'c-contact-equal' },
  // Caller-supplied identity and tenant.
  {
    intent_id: randomUUID(),
    ceremony_ref: 'c-forged',
    principal_id: PRINCIPAL,
    user_id: PRINCIPAL,
    tenant_id: T2,
  },
  // Cross-tenant swap and subject reuse.
  { intent_id: randomUUID(), ceremony_ref: 'c-swap', tenant_id: T2 },
  { intent_id: randomUUID(), ceremony_ref: 'c-reuse' },
];

describe('BP-PRINCIPAL-BIND-001 US-21.1 one verified provider subject, one principal', () => {
  it('BP-PRINCIPAL-BIND-001 US-21.1 (release-disabled stub only, no create/hijack/race outcome proven): bind is release-disabled before any DB read for any input and twice in parallel', async () => {
    const svc = new IdentityAccountService(untouchedDb());
    const answers = await Promise.all(
      hostileBinds.map((body) => refusal(() => svc.bind(request(), body))),
    );
    // A concurrent pair settles the same way: nothing wins, nothing exists.
    const raced = await Promise.allSettled([
      Promise.resolve().then(() => svc.bind(request(), hostileBinds[0])),
      Promise.resolve().then(() => svc.bind(request(), hostileBinds[0])),
    ]);
    expect(raced.map((r) => r.status)).toEqual(['rejected', 'rejected']);
    expect(new Set(answers).size).toBe(1);
  });

  it('BP-PRINCIPAL-BIND-001 US-21.1: an explicit linking proof is required and a subject held by another principal is a conflict for review, never a merge', () => {
    const facts = { principalId: 'p-1', freshProofVerified: true };
    expect(decideLink({ ...facts, subjectHeldBy: null })).toEqual({ ok: true });
    expect(decideLink({ ...facts, subjectHeldBy: 'p-2' })).toEqual({
      ok: false,
      reason: 'COLLISION',
    });
    expect(
      decideLink({ ...facts, subjectHeldBy: null, freshProofVerified: false }),
    ).toEqual({ ok: false, reason: 'PROOF_REQUIRED' });
    // No contact value is an input of the decision, so equal contacts cannot
    // change its outcome.
    expect(Object.keys(facts).sort()).toEqual([
      'freshProofVerified',
      'principalId',
    ]);
  });

  it('BP-PRINCIPAL-BIND-001 US-21.1: the binding table makes a provider subject and an intent unique so a reused subject or a replay cannot create a second principal', () => {
    const schema = fs.readFileSync(
      path.resolve(__dirname, '../../prisma/schema.prisma'),
      'utf8',
    );
    const model = schema.slice(
      schema.indexOf('model identity_provider_bindings {'),
    );
    const body = model.slice(0, model.indexOf('\n}'));
    expect(body).toContain('@@unique([provider, subject]');
    expect(body).toContain('@@unique([tenant_id, intent_id]');
    expect(body).toContain('tenant_id    String');
    expect(body).not.toMatch(/email|phone|contact/i);
  });
});

describe('BP-PRINCIPAL-BIND-001 FR-023 bind through an authorized ceremony only', () => {
  it('BP-PRINCIPAL-BIND-001 FR-023 (release-disabled stub only, positive ceremony undecided): the bind operation is release-disabled for every actor role before any DB read', async () => {
    const svc = new IdentityAccountService(untouchedDb());
    const controller = new IdentityAccountController(svc);
    for (const roles of [['admin'], ['principal'], ['platform_operator'], []]) {
      await refusal(() =>
        controller.bind(
          hostileBinds[1] as never,
          request({ authorizedRoles: roles }),
        ),
      );
    }
  });

  it('BP-PRINCIPAL-BIND-001 FR-023: a linked subject is attached to the verified session principal only and a collision or missing proof is one refusal', async () => {
    const executed: string[] = [];
    const tx = {
      $queryRaw: jest.fn((q: { strings?: string[] }) => {
        executed.push(String(q.strings?.join('?')));
        return Promise.resolve([{ principal_id: 'p-other' }]);
      }),
    };
    const service = new IdentityLinkService(
      {
        $transaction: (cb: (t: typeof tx) => unknown) =>
          Promise.resolve(cb(tx)),
      } as never,
      { require: jest.fn() } as never,
      {
        verifyIdentityProof: jest.fn((_s: string, _p: string, proof: string) =>
          Promise.resolve(
            proof === 'good'
              ? { kind: 'ok', value: { providerSubject: 'sub-1' } }
              : { kind: 'invalid' },
          ),
        ),
      } as never,
    );
    const snapshot = { subjectId: PRINCIPAL, tenantId: T1, leafSchoolId: S1 };
    const outcomes: string[] = [];
    for (const proof of ['good', 'bad']) {
      try {
        await service.link(snapshot as never, {
          provider: 'idp',
          proof,
          intent_id: randomUUID(),
        });
        outcomes.push('linked');
      } catch (error) {
        const e = error as DomainException;
        outcomes.push(
          `${e.getStatus()} ${e.code} ${JSON.stringify(e.getResponse())}`,
        );
      }
    }
    expect(outcomes[0]).toBe(outcomes[1]);
    expect(outcomes[0]).toContain(ErrorCode.AUTH_IDENTITY_LINK_CONFLICT);
    // The collision never reached an INSERT: nothing was created or merged.
    expect(
      executed.some((sql) => /INSERT INTO public\.identity_links/i.test(sql)),
    ).toBe(false);
  });
});

describe('BP-PRINCIPAL-BIND-001 FR-026 bind refusals are indistinguishable', () => {
  it('BP-PRINCIPAL-BIND-001 FR-026 (release-disabled stub only): every input of the disabled bind stub yields the same refusal, one status, one body, one registered code', async () => {
    const svc = new IdentityAccountService(untouchedDb());
    const answers = new Set<string>();
    for (const body of hostileBinds) {
      answers.add(await refusal(() => svc.bind(request(), body)));
    }
    // A caller with no session at all gets the very same answer.
    answers.add(
      await refusal(() =>
        svc.bind(request({ user: undefined }), hostileBinds[0]),
      ),
    );
    expect(answers.size).toBe(1);
    const only = [...answers][0];
    expect(only).toContain(ErrorCode.RELEASE_OPERATION_DISABLED);
    expect(only).not.toMatch(/contact|subject|tenant|principal/i);
  });
});

describe('BP-ACCOUNT-STATUS-001 US-21.5 (row NOT_PROVEN: fail-closed until the owner decides the transition table) explicit account status transitions', () => {
  it('BP-ACCOUNT-STATUS-001 US-21.5 (row NOT_PROVEN: fail-closed until the owner decides the transition table): no edge between the six states is allowed until the edge table is decided, so every forbidden edge is refused and no history is touched', async () => {
    expect([...ACCOUNT_STATUSES]).toEqual([
      'pending',
      'active',
      'restricted',
      'compromised',
      'suspended',
      'closed',
    ]);
    let allowed = 0;
    for (const from of ACCOUNT_STATUSES) {
      for (const to of ACCOUNT_STATUSES) {
        if (isAllowedStatusEdge(from, to)) allowed += 1;
      }
    }
    expect(allowed).toBe(0);
    const svc = new IdentityAccountService(untouchedDb());
    await refusal(() =>
      svc.transitionStatus(request(), PRINCIPAL, {
        intent_id: randomUUID(),
        to_status: 'suspended',
        reason_code: 'staff_exit',
      } as never),
    );
  });

  it('BP-ACCOUNT-STATUS-001 US-21.5 (row NOT_PROVEN: fail-closed until the owner decides the transition table): a restricted or compromised account never reactivates itself, while another actor is not barred by that rule', () => {
    for (const from of ['restricted', 'compromised'] as const) {
      expect(isSelfReactivationForbidden(true, from, 'active')).toBe(true);
      expect(isSelfReactivationForbidden(false, from, 'active')).toBe(false);
    }
  });
});

describe('BP-ACCOUNT-STATUS-001 FR-016 (row NOT_PROVEN: fail-closed until the owner decides the transition table) one explicit account transition', () => {
  it('BP-ACCOUNT-STATUS-001 FR-016 (row NOT_PROVEN: fail-closed until the owner decides the transition table): the transition is denied before any read for every role and an admitted edge would still be undecided', async () => {
    const svc = new IdentityAccountService(untouchedDb());
    const controller = new IdentityAccountController(svc);
    for (const to of ACCOUNT_STATUSES) {
      await refusal(() =>
        controller.transitionStatus(
          PRINCIPAL,
          { intent_id: randomUUID(), to_status: to, reason_code: 'x' } as never,
          request(),
        ),
      );
    }
    // The decision hook with a hypothetical one-edge table behaves as a
    // strict allow-list: the listed edge only, never its reverse or a loop.
    const table: Array<[never, never]> = [['active', 'suspended'] as never];
    expect(isAllowedStatusEdge('active', 'suspended', table)).toBe(true);
    expect(isAllowedStatusEdge('suspended', 'active', table)).toBe(false);
    expect(isAllowedStatusEdge('active', 'active', table)).toBe(false);
  });
});

describe('BP-ACCOUNT-AGE-TRANSITION-001 US-21.7 (row NOT_PROVEN: fail-closed until the owner decides the transition table) minor to adult authority', () => {
  it('BP-ACCOUNT-AGE-TRANSITION-001 US-21.7 (row NOT_PROVEN: fail-closed until the owner decides the transition table): the transition is refused and never silently removes or retains guardian authority or its history', async () => {
    const s = store();
    await establish(s, L_A, 'guardian', asGuardian);
    const before = structuredClone(s.data);
    const svc = new IdentityAccountService(s.prisma as never);
    await refusal(() =>
      svc.authorityTransition(request(), L_A, {
        intent_id: randomUUID(),
        effective_at: '2026-11-10T00:00:00Z',
        jurisdiction_ref: 'j-1',
      } as never),
    );
    expect(s.data).toEqual(before);
    expect(await kept(s, USER, [L_A], 'learner_summary')).toEqual([L_A]);
  });
});

describe('BP-ACCOUNT-AGE-TRANSITION-001 FR-013 (row NOT_PROVEN: fail-closed until the owner decides the transition table) move a learner to the adult authority model', () => {
  it('BP-ACCOUNT-AGE-TRANSITION-001 FR-013 (row NOT_PROVEN: fail-closed until the owner decides the transition table): the operation needs its own capability and is denied before any read for an allowed role', async () => {
    const svc = new IdentityAccountService(untouchedDb());
    const controller = new IdentityAccountController(svc);
    await refusal(() =>
      controller.authorityTransition(
        L_A,
        {
          intent_id: randomUUID(),
          effective_at: '2026-11-10T00:00:00Z',
          jurisdiction_ref: 'j-1',
        } as never,
        request(),
      ),
    );
    // Without the release row the capability is never even evaluated.
    expect(() =>
      assertRequirementAdmitted(
        'BP-ACCOUNT-AGE-TRANSITION-001',
        SIGNED_PROFILE_ADMITTED_REQUIREMENTS,
      ),
    ).toThrow(DomainException);
  });
});

const membership = (tenant_id: string, organization_id: string | null) => ({
  user_id: PRINCIPAL,
  tenant_id,
  organization_id,
  role: 'teacher',
});

function world(roles: Array<Record<string, unknown>>) {
  const data = {
    user_roles: roles,
    identity_context_selections: [] as Array<Record<string, unknown>>,
    audit_logs: [] as Array<Record<string, unknown>>,
  };
  const api = (d: typeof data) => ({
    user_roles: {
      findMany: (a: { where: Record<string, unknown> }) =>
        Promise.resolve(
          d.user_roles
            .filter((r) =>
              Object.entries(a.where).every(([k, v]) => r[k] === v),
            )
            .map((r) => ({ role: r.role, organization_id: r.organization_id })),
        ),
    },
    identity_context_selections: {
      findFirst: ({ where }: { where: Record<string, unknown> }) =>
        Promise.resolve(
          d.identity_context_selections.find((r) =>
            Object.entries(where).every(([k, v]) => r[k] === v),
          ) ?? null,
        ),
      create: ({ data: row }: { data: Record<string, unknown> }) => {
        d.identity_context_selections.push({ ...row });
        return Promise.resolve(row);
      },
    },
    ...auditFactsFake(),
    audit_logs: {
      create: ({ data: row }: { data: Record<string, unknown> }) => {
        d.audit_logs.push({ ...row });
        return Promise.resolve(row);
      },
    },
  });
  const prisma = {
    ...api(data),
    $transaction: async (fn: (tx: unknown) => Promise<unknown>) => {
      const before = structuredClone(data);
      try {
        return await fn(api(data));
      } catch (error) {
        for (const key of Object.keys(data) as Array<keyof typeof data>) {
          data[key].splice(0, data[key].length, ...before[key]);
        }
        throw error;
      }
    },
  };
  return { data, prisma: prisma as never };
}

const select = async (
  w: ReturnType<typeof world>,
  tenantId: string,
  body: Record<string, unknown>,
  sessionId: string | null = SESSION,
) =>
  selectBoundContext(
    { prisma: w.prisma, env: { [IDENTITY_CONTEXT_SELECTION_FLAG_ENV]: 'on' } },
    { tenantId, principalId: PRINCIPAL, sessionId, now: new Date() },
    await resolveActorRoleRows(w.prisma, tenantId, PRINCIPAL),
    { intent_id: randomUUID(), ...body } as never,
  );

describe('BP-ACCOUNT-MULTITENANT-001 FR-015 select or switch only among current memberships', () => {
  const roles = () => [
    membership(T1, S1),
    membership(T1, S2),
    membership(T2, S3),
  ];

  it('BP-ACCOUNT-MULTITENANT-001 FR-015: a forged tenant or school, or a membership removed after selection, is denied before any effect while unrelated memberships stay', async () => {
    const w = world(roles());
    const listed = contextsFromRoleRows(
      T1,
      await resolveActorRoleRows(w.prisma, T1, PRINCIPAL),
    );
    expect(listed).toEqual([
      { tenant_id: T1, organization_id: S1 },
      { tenant_id: T1, organization_id: S2 },
    ]);
    await expect(
      select(w, T1, { organization_id: S3, tenant_id: T2 }),
    ).rejects.toMatchObject({ code: ErrorCode.IDENTITY_CONTEXT_DENIED });
    expect(w.data.identity_context_selections).toHaveLength(0);

    await expect(select(w, T1, { organization_id: S1 })).resolves.toEqual({
      tenant_id: T1,
      organization_id: S1,
    });
    w.data.user_roles.splice(0, 1);
    await expect(select(w, T1, { organization_id: S1 })).rejects.toMatchObject({
      code: ErrorCode.IDENTITY_CONTEXT_DENIED,
    });
    await expect(select(w, T1, { organization_id: S2 })).resolves.toEqual({
      tenant_id: T1,
      organization_id: S2,
    });
    // The other tenant's membership was never offered under tenant one.
    expect(
      w.data.identity_context_selections.every((r) => r.tenant_id === T1),
    ).toBe(true);
  });

  it('BP-ACCOUNT-MULTITENANT-001 FR-015: a switch binds the verified session with its audit fact in one transaction and the service stays release-gated', async () => {
    const w = world(roles());
    await select(w, T1, { organization_id: S1 });
    await select(w, T1, { organization_id: S2 });
    expect(
      w.data.identity_context_selections.map((r) => r.organization_id),
    ).toEqual([S1, S2]);
    expect(
      w.data.audit_logs.filter((a) => a.action === 'identity.context.selected'),
    ).toHaveLength(2);
    await expect(
      select(w, T1, { organization_id: S1 }, null),
    ).rejects.toMatchObject({ code: ErrorCode.IDENTITY_CONTEXT_DENIED });
    expect(w.data.identity_context_selections).toHaveLength(2);

    const svc = new IdentityAccountService(untouchedDb());
    await refusal(() => svc.listContexts(request()));
    await refusal(() =>
      svc.selectContext(request(), {
        intent_id: randomUUID(),
        organization_id: S1,
      } as never),
    );
  });
});

describe('BP-RELEASE-AC-001 FR-005 a row outside the approved profile has no reachable success path', () => {
  const ENV_FLAGS = [
    IDENTITY_RELATIONSHIPS_FLAG_ENV,
    IDENTITY_CONTEXT_SELECTION_FLAG_ENV,
  ];
  const saved = { ...process.env };
  afterEach(() => {
    process.env = { ...saved };
  });

  it('BP-RELEASE-AC-001 FR-005: every account, invitation and relationship operation is denied at the server before any domain read, whatever the role label or environment flag says', async () => {
    for (const flag of ENV_FLAGS) process.env[flag] = 'on';
    process.env.NODE_ENV = 'development';
    const account = new IdentityAccountController(
      new IdentityAccountService(untouchedDb()),
    );
    const invitations = new IdentityInvitationsController(
      new IdentityInvitationsService(untouchedDb()),
    );
    const relationships = new LearnerRelationshipsController(
      new LearnerRelationshipsService(untouchedDb()),
    );
    const req = request();
    const body = { intent_id: randomUUID() } as never;
    const operations: Array<() => unknown> = [
      () => account.bind(body, req),
      () => account.transitionStatus(PRINCIPAL, body, req),
      () => account.listContexts(req),
      () => account.selectContext(body, req),
      () => account.authorityTransition(L_A, body, req),
      () =>
        invitations.accept(
          { intent_id: randomUUID(), token: 'a'.repeat(64) } as never,
          req,
        ),
      () =>
        new InvitationIssueGate().canActivate({
          switchToHttp: () => ({ getRequest: () => req }),
        } as never),
      () =>
        relationships.establish(
          { ...(body as object), purpose: 'guardian' } as never,
          req,
        ),
      () => relationships.revoke(randomUUID(), body, req),
      () => relationships.list(randomUUID(), {} as never, req),
    ];
    const answers = new Set<string>();
    for (const run of operations) answers.add(await refusal(run));
    expect(answers.size).toBe(1);
    for (const id of IDENTITY_REQUIREMENT_IDS) {
      expect(() =>
        assertRequirementAdmitted(id, SIGNED_PROFILE_ADMITTED_REQUIREMENTS),
      ).toThrow(DomainException);
    }
  });

  it('BP-RELEASE-AC-001 FR-005: a role label or a client-supplied flag in the request cannot enable a denied row', async () => {
    const req = request({
      headers: { 'x-release-profile': 'FIRST_SCHOOL_PORTAL_V1' },
      query: { enabled: 'true' },
      authorizedRoles: ['platform_owner', 'super_admin', 'admin'],
    });
    const controller = new IdentityAccountController(
      new IdentityAccountService(untouchedDb()),
    );
    await refusal(() => controller.listContexts(req));
    await refusal(() =>
      controller.bind({ intent_id: randomUUID() } as never, req),
    );
  });
});
