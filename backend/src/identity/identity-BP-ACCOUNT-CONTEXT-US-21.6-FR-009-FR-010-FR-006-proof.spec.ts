import { auditFactsFake } from '../audit/integrity/testing/audit-facts.spec-helper';
import * as fs from 'fs';
import * as path from 'path';
import { randomUUID } from 'crypto';
import { ConflictException } from '@nestjs/common';
import { ErrorCode } from '../common/errors/error-codes';
import { resolveActorRoleRows } from '../common/organization-scope.helper';
import { decideLink } from '../auth-ceremonies/identity-link-policy.helper';
import { IdentityAccountService } from './identity-account.service';
import {
  contextsFromRoleRows,
  selectContext,
} from './identity-contexts.helper';
import {
  IDENTITY_CONTEXT_SELECTION_FLAG_ENV,
  selectBoundContext,
} from './identity-context-selection.helper';
import { issueIdentityInvitation } from './identity-invitation-issue.helper';
import { narrowLearnersForPath } from './learner-relationship-path-narrowing.helper';
import {
  IDENTITY_RELATIONSHIPS_FLAG_ENV,
  resolvePrincipalParties,
} from './learner-relationship-live-set.helper';

/**
 * BP-ACCOUNT-MULTITENANT-001 / US-21.6, BP-CAND-0077 / FR-009,
 * BP-CAND-0041 / FR-010 and BP-GLOBAL-AC-005 / FR-006.
 *
 * Real helpers over an in-memory user_roles / selection store. Only the
 * database tables are doubles.
 */
const TENANT_A = '0a000000-0000-4000-8000-00000000000a';
const TENANT_B = '0b000000-0000-4000-8000-00000000000b';
const S1 = '11111111-1111-4111-8111-111111111111';
const S2 = '22222222-2222-4222-8222-222222222222';
const S3 = '33333333-3333-4333-8333-333333333333';
const PRINCIPAL = 'a0000000-0000-4000-8000-0000000000a0';
const SESSION = 'b0000000-0000-4000-8000-0000000000b0';
const ON = { [IDENTITY_CONTEXT_SELECTION_FLAG_ENV]: 'on' };

type Row = Record<string, unknown>;

/** In-memory role rows, selections and audit; transactions roll back on error. */
function world(roles: Row[]) {
  const data = {
    user_roles: roles,
    identity_context_selections: [] as Row[],
    audit_logs: [] as Row[],
  };
  const api = (d: typeof data) => ({
    user_roles: {
      findMany: async (a: { where: Row }) =>
        d.user_roles
          .filter((r) => Object.entries(a.where).every(([k, v]) => r[k] === v))
          .map((r) => ({ role: r.role, organization_id: r.organization_id })),
    },
    identity_context_selections: {
      findFirst: async ({ where }: { where: Row }) => {
        const hit = d.identity_context_selections.find((r) =>
          Object.entries(where).every(([k, v]) => r[k] === v),
        );
        return hit ? { ...hit } : null;
      },
      create: async ({ data: row }: { data: Row }) => {
        d.identity_context_selections.push({ ...row });
        return row;
      },
    },
    ...auditFactsFake(),
    audit_logs: {
      create: async ({ data: row }: { data: Row }) => {
        d.audit_logs.push({ ...row });
        return row;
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

const membership = (tenant_id: string, organization_id: string | null) => ({
  user_id: PRINCIPAL,
  tenant_id,
  organization_id,
  role: 'teacher',
});

const select = async (
  w: ReturnType<typeof world>,
  tenantId: string,
  body: Record<string, unknown>,
  sessionId: string | null = SESSION,
) =>
  selectBoundContext(
    { prisma: w.prisma, env: ON },
    { tenantId, principalId: PRINCIPAL, sessionId, now: new Date() },
    await resolveActorRoleRows(w.prisma, tenantId, PRINCIPAL),
    { intent_id: randomUUID(), ...body } as never,
  );

describe('BP-ACCOUNT-MULTITENANT-001 US-21.6 select or switch only among live memberships', () => {
  const roles = () => [
    membership(TENANT_A, S1),
    membership(TENANT_A, S2),
    membership(TENANT_B, S3),
  ];

  it('BP-ACCOUNT-MULTITENANT-001 US-21.6: the listed contexts are the live memberships of the session tenant only', async () => {
    const w = world(roles());
    const rowsA = await resolveActorRoleRows(w.prisma, TENANT_A, PRINCIPAL);
    expect(contextsFromRoleRows(TENANT_A, rowsA)).toEqual([
      { tenant_id: TENANT_A, organization_id: S1 },
      { tenant_id: TENANT_A, organization_id: S2 },
    ]);
    const rowsB = await resolveActorRoleRows(w.prisma, TENANT_B, PRINCIPAL);
    expect(contextsFromRoleRows(TENANT_B, rowsB)).toEqual([
      { tenant_id: TENANT_B, organization_id: S3 },
    ]);
  });

  it('BP-ACCOUNT-MULTITENANT-001 US-21.6: a forged tenant claim or another tenant school is denied before any effect', async () => {
    const w = world(roles());
    // Session tenant A, body claims tenant B and school S3 of tenant B.
    const denied = await select(w, TENANT_A, {
      organization_id: S3,
      tenant_id: TENANT_B,
    }).catch((e: unknown) => e);
    expect(denied).toMatchObject({ code: ErrorCode.IDENTITY_CONTEXT_DENIED });
    expect(w.data.identity_context_selections).toHaveLength(0);
    // Positive counterpart: the same call for a live school binds.
    await expect(
      select(w, TENANT_A, { organization_id: S1, tenant_id: TENANT_B }),
    ).resolves.toEqual({ tenant_id: TENANT_A, organization_id: S1 });
    expect(w.data.identity_context_selections[0]).toMatchObject({
      tenant_id: TENANT_A,
      session_id: SESSION,
    });
  });

  it('BP-ACCOUNT-MULTITENANT-001 US-21.6: a membership removed between list and select is denied while the others stay selectable', async () => {
    const w = world(roles());
    await expect(select(w, TENANT_A, { organization_id: S1 })).resolves.toEqual(
      {
        tenant_id: TENANT_A,
        organization_id: S1,
      },
    );
    // S1 membership is removed after it was listed and selected.
    w.data.user_roles.splice(0, 1);
    const denied = await select(w, TENANT_A, { organization_id: S1 }).catch(
      (e: unknown) => e,
    );
    expect(denied).toMatchObject({ code: ErrorCode.IDENTITY_CONTEXT_DENIED });
    await expect(select(w, TENANT_A, { organization_id: S2 })).resolves.toEqual(
      {
        tenant_id: TENANT_A,
        organization_id: S2,
      },
    );
    // The denial fact names no principal, school, session or requested id.
    const denial = w.data.audit_logs.find(
      (a) => a.action === 'identity.context.denied',
    );
    expect(denial).toMatchObject({
      user_id: null,
      school_id: null,
      resource_id: null,
      status: 'denied',
    });
    expect(JSON.stringify(denial)).not.toMatch(
      new RegExp(`${S1}|${PRINCIPAL}|${SESSION}`),
    );
  });

  it('BP-ACCOUNT-MULTITENANT-001 US-21.6: a switch rebinds the verified session in one transaction with its audit fact, and a missing session binds nothing', async () => {
    const w = world(roles());
    const first = await select(w, TENANT_A, { organization_id: S1 });
    const switched = await select(w, TENANT_A, { organization_id: S2 });
    expect(first.organization_id).toBe(S1);
    expect(switched.organization_id).toBe(S2);
    expect(
      w.data.identity_context_selections.map((r) => r.organization_id),
    ).toEqual([S1, S2]);
    expect(
      w.data.audit_logs.filter((a) => a.action === 'identity.context.selected'),
    ).toHaveLength(2);
    // No verified session id: refused, nothing bound or audited as selected.
    const before = w.data.identity_context_selections.length;
    await expect(
      select(w, TENANT_A, { organization_id: S1 }, null),
    ).rejects.toMatchObject({ code: ErrorCode.IDENTITY_CONTEXT_DENIED });
    expect(w.data.identity_context_selections).toHaveLength(before);
  });

  it('BP-ACCOUNT-MULTITENANT-001 US-21.6: one intent is zero-or-one effect and a different request under it is a conflict', async () => {
    const w = world(roles());
    const intent = randomUUID();
    const a = await select(w, TENANT_A, {
      intent_id: intent,
      organization_id: S1,
    });
    const b = await select(w, TENANT_A, {
      intent_id: intent,
      organization_id: S1,
    });
    expect(b).toEqual(a);
    expect(w.data.identity_context_selections).toHaveLength(1);
    await expect(
      select(w, TENANT_A, { intent_id: intent, organization_id: S2 }),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(w.data.identity_context_selections).toHaveLength(1);
  });

  it('BP-ACCOUNT-MULTITENANT-001 US-21.6: a school-only principal cannot choose the broader tenant-wide context', async () => {
    const w = world(roles());
    await expect(
      select(w, TENANT_A, { organization_id: null }),
    ).rejects.toMatchObject({ code: ErrorCode.IDENTITY_CONTEXT_DENIED });
    // Positive counterpart: a tenant-wide membership does offer it.
    const wide = world([membership(TENANT_A, null)]);
    await expect(
      select(wide, TENANT_A, { organization_id: null }),
    ).resolves.toEqual({ tenant_id: TENANT_A, organization_id: null });
  });
});

describe('BP-CAND-0077 FR-009 the request resolves the live authority chain and nothing else creates scope', () => {
  it('BP-CAND-0077 FR-009: a principal with no live membership in the tenant resolves no context and selects nothing', async () => {
    const w = world([membership(TENANT_B, S3)]);
    const rows = await resolveActorRoleRows(w.prisma, TENANT_A, PRINCIPAL);
    expect(rows).toEqual([]);
    expect(contextsFromRoleRows(TENANT_A, rows)).toEqual([]);
    expect(() => selectContext(TENANT_A, rows, S3)).toThrow(
      expect.objectContaining({ code: ErrorCode.IDENTITY_CONTEXT_DENIED }),
    );
    await expect(
      select(w, TENANT_A, { organization_id: S3, tenant_id: TENANT_B }),
    ).rejects.toMatchObject({ code: ErrorCode.IDENTITY_CONTEXT_DENIED });
    expect(w.data.identity_context_selections).toHaveLength(0);
  });

  it('BP-CAND-0077 FR-009: a refused identity read still needs a verified tenant and actor before any lookup', async () => {
    const w = world([membership(TENANT_A, S1)]);
    await expect(resolveActorRoleRows(w.prisma, '', PRINCIPAL)).rejects.toThrow(
      'Cannot resolve the caller organization scope',
    );
    await expect(resolveActorRoleRows(w.prisma, TENANT_A, '')).rejects.toThrow(
      'Cannot resolve the caller organization scope',
    );
  });

  it('BP-CAND-0077 FR-009: with no admitted release profile the context operations answer the disabled refusal before any membership read', async () => {
    const reads = jest.fn();
    const prisma = { user_roles: { findMany: reads } };
    const service = new IdentityAccountService(prisma as never);
    const req = {
      user: { sub: PRINCIPAL, tenant_id: TENANT_A },
      authorizedRoles: ['teacher'],
    } as never;
    await expect(service.listContexts(req)).rejects.toMatchObject({
      code: ErrorCode.RELEASE_OPERATION_DISABLED,
    });
    await expect(
      service.selectContext(req, {
        intent_id: randomUUID(),
        organization_id: S1,
      } as never),
    ).rejects.toMatchObject({ code: ErrorCode.RELEASE_OPERATION_DISABLED });
    expect(reads).not.toHaveBeenCalled();
  });

  it('BP-CAND-0077 FR-009: a relationship answer needs a live relationship in the principal school scope, never a header, role label or claim', async () => {
    const rel = {
      tenant_id: TENANT_A,
      organization_id: S1,
      learner_id: 'l-1',
      party_type: 'principal',
      party_id: PRINCIPAL,
      purpose: 'guardian',
      state: 'active',
      effective_from: new Date(Date.now() - 86_400_000),
      effective_to: null,
    };
    const prisma = {
      guardians: { findMany: async () => [] },
      organizations: { findMany: async () => [{ id: S1 }, { id: S2 }] },
      learner_relationships: {
        findMany: async () => [rel],
      },
    } as never;
    const env = { [IDENTITY_RELATIONSHIPS_FLAG_ENV]: 'on' };
    expect(
      await narrowLearnersForPath(
        prisma,
        TENANT_A,
        [S1],
        PRINCIPAL,
        ['l-1', 'l-2'],
        'learner_summary',
        { env },
      ),
    ).toEqual(['l-1']);
    // Same rows, but the school the caller is authorised for excludes S1.
    expect(
      await narrowLearnersForPath(
        prisma,
        TENANT_A,
        [S2],
        PRINCIPAL,
        ['l-1'],
        'learner_summary',
        { env },
      ),
    ).toEqual([]);
    // A different tenant never sees the row.
    expect(
      await narrowLearnersForPath(
        prisma,
        TENANT_B,
        [S1],
        PRINCIPAL,
        ['l-1'],
        'learner_summary',
        { env },
      ),
    ).toEqual([]);
  });
});

describe('BP-CAND-0041 FR-010 identity, membership and relationship are separate records and contact is never a key', () => {
  it('BP-CAND-0041 FR-010: a verified provider subject held by another principal is a conflict for review, never a merge, whatever the contact', () => {
    expect(
      decideLink({
        principalId: 'p-1',
        subjectHeldBy: 'p-2',
        freshProofVerified: true,
      }),
    ).toEqual({ ok: false, reason: 'COLLISION' });
    expect(
      decideLink({
        principalId: 'p-1',
        subjectHeldBy: null,
        freshProofVerified: false,
      }),
    ).toEqual({ ok: false, reason: 'PROOF_REQUIRED' });
    expect(
      decideLink({
        principalId: 'p-1',
        subjectHeldBy: null,
        freshProofVerified: true,
      }),
    ).toEqual({ ok: true });
  });

  it('BP-CAND-0041 FR-010: two guardian records sharing one phone stay separate; a relationship grants only the named record and user-id principals resolve by id', async () => {
    const SHARED_PHONE = '+254700000000';
    const prisma = {
      guardians: {
        findMany: jest.fn(async (a: { where: Row }) =>
          [
            {
              id: 'g-1',
              tenant_id: TENANT_A,
              user_id: 'u-1',
              phone: SHARED_PHONE,
            },
            {
              id: 'g-2',
              tenant_id: TENANT_A,
              user_id: 'u-2',
              phone: SHARED_PHONE,
            },
          ].filter(
            (g) =>
              g.tenant_id === a.where.tenant_id &&
              g.user_id === a.where.user_id,
          ),
        ),
      },
    } as never;
    expect(await resolvePrincipalParties(prisma, TENANT_A, 'u-1')).toEqual([
      { party_type: 'guardian', party_id: 'g-1' },
      { party_type: 'principal', party_id: 'u-1' },
    ]);
    expect(await resolvePrincipalParties(prisma, TENANT_A, 'u-2')).toEqual([
      { party_type: 'guardian', party_id: 'g-2' },
      { party_type: 'principal', party_id: 'u-2' },
    ]);
    // A user id with no guardian record gets no guardian party from the phone.
    expect(await resolvePrincipalParties(prisma, TENANT_A, 'u-3')).toEqual([
      { party_type: 'principal', party_id: 'u-3' },
    ]);
    expect(await resolvePrincipalParties(prisma, '', 'u-1')).toEqual([]);

    const grants = {
      guardians: (prisma as never as { guardians: unknown }).guardians,
      organizations: { findMany: async () => [{ id: S1 }] },
      learner_relationships: {
        // Only g-1 holds the relationship although g-2 shares the phone.
        findMany: async (a: { where: { AND: Array<{ OR?: Row[] }> } }) => {
          const parties = a.where.AND[1].OR ?? [];
          return parties.some((p) => p.party_id === 'g-1')
            ? [
                {
                  tenant_id: TENANT_A,
                  organization_id: S1,
                  learner_id: 'l-1',
                  party_type: 'guardian',
                  party_id: 'g-1',
                  purpose: 'guardian',
                  state: 'active',
                  effective_from: new Date(Date.now() - 86_400_000),
                  effective_to: null,
                },
              ]
            : [];
        },
      },
    } as never;
    const env = { [IDENTITY_RELATIONSHIPS_FLAG_ENV]: 'on' };
    expect(
      await narrowLearnersForPath(
        grants,
        TENANT_A,
        [S1],
        'u-1',
        ['l-1'],
        'learner_summary',
        { env },
      ),
    ).toEqual(['l-1']);
    expect(
      await narrowLearnersForPath(
        grants,
        TENANT_A,
        [S1],
        'u-2',
        ['l-1'],
        'learner_summary',
        { env },
      ),
    ).toEqual([]);
  });

  it('BP-CAND-0041 FR-010: no feature 21 query or DTO uses an email or phone as party identity', () => {
    const files: string[] = [];
    const walk = (dir: string) => {
      for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, e.name);
        if (e.isDirectory()) walk(full);
        else if (e.name.endsWith('.ts') && !e.name.endsWith('.spec.ts'))
          files.push(full);
      }
    };
    walk(__dirname);
    expect(files.length).toBeGreaterThan(20);
    const queryOnContact =
      /\bwhere\s*:\s*\{[^}]*\b(email|phone|phone_primary|phone_secondary)\b/s;
    const offenders = files
      .filter((f) => queryOnContact.test(fs.readFileSync(f, 'utf8')))
      .map((f) => path.basename(f));
    expect(offenders).toEqual([]);
    // Positive control: the scan really flags such a query.
    expect(queryOnContact.test('x.findFirst({ where: { email } })')).toBe(true);
  });
});

describe('BP-GLOBAL-AC-005 FR-006 online-only: no offline queue and a lost response retries online under the same intent', () => {
  it('BP-GLOBAL-AC-005 FR-006: no backend offline module names a feature 21 route or operation', () => {
    const sources: string[] = [];
    const walk = (dir: string) => {
      for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, e.name);
        if (e.isDirectory()) walk(full);
        else if (e.name.endsWith('.ts') && !e.name.includes('.spec.'))
          sources.push(full);
      }
    };
    for (const d of ['offline', 'sync', 'queues']) {
      walk(path.resolve(__dirname, '..', d));
    }
    expect(sources.length).toBeGreaterThan(5);
    const naming =
      /['"`]\/?(identity\/|relationships\b|learners\/[^'"`]*\/relationships)|BP-(INVITATION|PRINCIPAL-BIND|GUARDIAN-LINK|PAYER-LINK|PICKUP-LINK|SPONSOR-LINK|EMERGENCY-CONTACT-LINK|ACCOUNT-MULTITENANT)/;
    const offenders = sources.filter((f) =>
      naming.test(fs.readFileSync(f, 'utf8')),
    );
    expect(offenders.map((f) => path.basename(f))).toEqual([]);
    expect(naming.test("'/identity/invitations'")).toBe(true);
  });

  it('BP-GLOBAL-AC-005 FR-006: an invitation issue whose response was lost is retried online and reproduces the first effect without a second row', async () => {
    Object.assign(process.env, {
      ENCRYPTION_KEY: 'test-only-key',
      BFF_INVITATION_EXPIRY_SECONDS: String(72 * 3600),
      BFF_SETUP_LINK_SECONDS: String(72 * 3600),
      BFF_CEREMONY_ISSUE_LIMIT: '3',
      BFF_CEREMONY_ISSUE_WINDOW_SECONDS: '3600',
      BFF_CEREMONY_CLAIM_ATTEMPTS: '3',
      BFF_VERIFICATION_LIMIT: '3',
      BFF_VERIFICATION_WINDOW_SECONDS: '900',
    });
    const created: Row[] = [];
    const tx = {
      identity_invitations: {
        create: jest.fn(async ({ data }: { data: Row }) => {
          created.push(data);
          return {
            id: 'inv-1',
            state: 'pending',
            expires_at: data.expires_at,
            version: 1,
          };
        }),
      },
      ...auditFactsFake(),
      audit_logs: { create: jest.fn(async () => ({})) },
    };
    const prisma = {
      identity_invitations: {
        // The retry finds the first attempt's row by (tenant, inviter, intent).
        findFirst: jest.fn(async () =>
          created.length
            ? {
                id: 'inv-1',
                state: 'pending',
                expires_at: created[0].expires_at,
                version: 1,
                request_digest: created[0].request_digest,
              }
            : null,
        ),
        count: jest.fn(async () => 0),
      },
      $transaction: jest.fn(async (fn: (t: typeof tx) => unknown) => fn(tx)),
    };
    const deliver = jest.fn(async () => 'sent' as const);
    const deps = {
      prisma: prisma as never,
      ports: {
        withinInviterCeiling: async () => true,
        separationOfDutyClear: async () => true,
        deliver,
        grantOnAcceptance: async () => null,
      },
    };
    const ctx = {
      tenantId: TENANT_A,
      actorUserId: PRINCIPAL,
      scope: { tenantWide: false, organizationIds: [S1] },
      now: new Date('2026-11-10T12:00:00.000Z'),
    };
    const body = {
      intent_id: randomUUID(),
      organization_id: S1,
      contact_email: 'invitee@example.org',
      capability_ceiling_ref: 'ceiling:teacher',
    };
    const first = await issueIdentityInvitation(deps, ctx, body);
    const retry = await issueIdentityInvitation(deps, ctx, body);
    expect(retry).toEqual(first);
    expect(created).toHaveLength(1);
    expect(deliver).toHaveBeenCalledTimes(1);
  });
});
