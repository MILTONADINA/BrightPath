import { Prisma } from '@prisma/client';
import { unitPrisma } from '../auth/role-grants/role-grants.spec-helper';
import { mockPrismaTransaction } from '../common/testing/prisma-sql.spec-helper';
import { auditFactsTableFake } from '../audit/integrity/testing/audit-facts.spec-helper';
import { createHash } from 'node:crypto';
import { reissueIdentityInvitation } from './identity-invitation-reissue.helper';
import type { InvitationPolicyPorts } from './identity-invitation.ports';
import { IdentityInvitationsService } from './identity-invitations.service';
import { RelationshipReleaseGate } from './learner-relationships-release.guard';
import * as guardianBinding from './identity-invitation-guardian-binding.helper';

/**
 * INV-SEC-221: reissue revokes the pending invitation and issues its
 * replacement in ONE transaction. The store below is a stateful in-memory
 * stand-in whose $transaction restores every table when the work throws, so
 * "nothing is half done" is observable, and which enforces the invitation
 * table's unique keys.
 */
jest.mock('./identity-ceremony.config', () => ({
  requireIdentityCeremonyConfig: jest.fn(() => ({})),
  invitationExpiresAt: jest.fn(() => new Date('2026-06-01T00:00:00.000Z')),
}));
jest.mock('./identity-invitation-token.helper', () => {
  const { createHash: sha } = require('node:crypto');
  let n = 0;
  return {
    digestInvitationContact: jest.fn((v: string) => `contact:${v}`),
    hashInvitationToken: jest.fn((t: string) =>
      sha('sha256').update(t).digest('hex'),
    ),
    issueInvitationToken: jest.fn(() => `CANARYTOKEN-${(n += 1)}`),
  };
});
jest.mock('./learner-relationship-write.helper', () => ({
  relationshipRequestDigest: jest.fn(
    (op: string, actor: string, content: object) =>
      `${op}:${actor}:${JSON.stringify(content)}`,
  ),
  isUniqueViolation: () => false,
}));

const TENANT = 'tenant-1';
const ORG = 'org-1';
const ACTOR = 'actor-1';
const NOW = new Date('2026-01-01T00:00:00.000Z');
const ORIGIN = 'https://portal.example';
const OLD = '11111111-1111-4111-8111-111111111111';
const INTENT = '22222222-2222-4222-8222-222222222222';
const ctx = (organizationIds = [ORG]) => ({
  tenantId: TENANT,
  actorUserId: ACTOR,
  scope: { tenantWide: false, organizationIds },
  now: NOW,
});

type Row = Record<string, unknown>;

function oldRow(over: Row = {}): Row {
  return {
    id: OLD,
    tenant_id: TENANT,
    organization_id: ORG,
    token_hash: 'old-hash',
    intended_contact_digest: 'contact:ada@school.example',
    capability_ceiling_ref: 'ceiling:teacher',
    purpose: 'staff',
    relationship_id: null,
    state: 'pending',
    expires_at: new Date('2026-02-01T00:00:00.000Z'),
    issued_by: ACTOR,
    issue_intent_id: '33333333-3333-4333-8333-333333333333',
    request_digest: 'seed',
    revoke_intent_id: null,
    version: 1,
    created_at: NOW,
    ...over,
  };
}

function store(initial: Row[] = [oldRow()]) {
  let rows = initial;
  let audits: Row[] = [];
  const dup = () =>
    new Prisma.PrismaClientKnownRequestError('unique', {
      code: 'P2002',
      clientVersion: 'test',
    });
  const eq = (r: Row, where: Row): boolean =>
    Object.entries(where).every(([k, c]) => {
      if (k === 'NOT') return r.id !== (c as Row).id;
      if (c && typeof c === 'object' && !(c instanceof Date)) {
        const cond = c as { in?: unknown[]; gt?: Date; gte?: Date };
        if (cond.in) return cond.in.includes(r[k]);
        if (cond.gt) return (r[k] as Date) > cond.gt;
        if (cond.gte) return (r[k] as Date) >= cond.gte;
      }
      return (r[k] ?? null) === (c ?? null);
    });
  const tx = {
    $executeRaw: jest.fn().mockResolvedValue(1),
    identity_invitations: {
      findFirst: jest.fn(({ where }: { where: Row }) =>
        Promise.resolve(rows.find((r) => eq(r, where)) ?? null),
      ),
      count: jest.fn(({ where }: { where: Row }) =>
        Promise.resolve(rows.filter((r) => eq(r, where)).length),
      ),
      updateMany: jest.fn(({ where, data }: { where: Row; data: Row }) => {
        const hit = rows.filter((r) => eq(r, where));
        for (const r of hit) Object.assign(r, data);
        return Promise.resolve({ count: hit.length });
      }),
      create: jest.fn(({ data }: { data: Row }) => {
        const row: Row = { id: `new-${rows.length}`, ...data };
        const clash = rows.some(
          (r) =>
            r.token_hash === row.token_hash ||
            (r.issued_by === row.issued_by &&
              r.issue_intent_id === row.issue_intent_id) ||
            (r.state === 'pending' &&
              row.state === 'pending' &&
              r.intended_contact_digest === row.intended_contact_digest &&
              r.organization_id === row.organization_id),
        );
        if (clash) return Promise.reject(dup());
        rows.push(row);
        return Promise.resolve(row);
      }),
    },
    audit_logs: {
      create: jest.fn(({ data }: { data: Row }) => {
        audits.push(data);
        return Promise.resolve(data);
      }),
    },
  };
  const prisma = unitPrisma();
  Object.assign(prisma, { $executeRaw: tx.$executeRaw });
  Object.assign(prisma.identity_invitations, tx.identity_invitations);
  Object.assign(prisma.audit_logs, tx.audit_logs);
  // The shared revoke (revokeInvitationInTx) dual-writes a chained audit fact (#894).
  Object.assign(prisma, auditFactsTableFake());
  mockPrismaTransaction(prisma, async (fn) => {
    const snapshot = rows.map((r) => ({ ...r }));
    const auditSnapshot = [...audits];
    try {
      return await fn(prisma);
    } catch (error) {
      rows = snapshot;
      audits = auditSnapshot;
      throw error;
    }
  });
  return { prisma, tx, rows: () => rows, audits: () => audits };
}

function ports(
  over: Partial<InvitationPolicyPorts> = {},
): InvitationPolicyPorts {
  return {
    withinInviterCeiling: jest.fn().mockResolvedValue(true),
    separationOfDutyClear: jest.fn().mockResolvedValue(true),
    deliver: jest.fn().mockResolvedValue('failed'),
    grantOnAcceptance: jest.fn(),
    ...over,
  };
}

const body = { intent_id: INTENT, expected_version: 1 };
const run = (
  s: ReturnType<typeof store>,
  over: {
    ports?: InvitationPolicyPorts;
    linkOrigin?: string | null;
    authorizeGuardian?: () => void;
    ctx?: ReturnType<typeof ctx>;
    id?: string;
    body?: typeof body;
  } = {},
) =>
  reissueIdentityInvitation(
    {
      prisma: s.prisma,
      ports: over.ports ?? ports(),
      linkOrigin: over.linkOrigin === undefined ? ORIGIN : over.linkOrigin,
      authorizeGuardian: over.authorizeGuardian ?? (() => undefined),
    },
    over.ctx ?? ctx(),
    over.id ?? OLD,
    over.body ?? body,
  );

describe('INV-SEC-221 invitation reissue', () => {
  afterEach(() => jest.restoreAllMocks());

  it('revokes the pending row and issues its replacement together, returning the link once', async () => {
    const s = store();
    const res = await run(s);
    expect(res.link_shown).toBe(true);
    expect(res.setup_link).toBe(
      `${ORIGIN}/accept#t=CANARYTOKEN-1&purpose=setup`,
    );
    const [old, next] = s.rows();
    expect(old).toMatchObject({
      state: 'revoked',
      version: 2,
      revoke_intent_id: INTENT,
      revoked_by: ACTOR,
    });
    expect(next).toMatchObject({
      state: 'pending',
      organization_id: ORG,
      capability_ceiling_ref: 'ceiling:teacher',
      intended_contact_digest: 'contact:ada@school.example',
      purpose: 'staff',
      issue_intent_id: INTENT,
      issued_by: ACTOR,
    });
    expect(res.id).toBe(next.id);
    expect(next.token_hash).toBe(
      createHash('sha256').update('CANARYTOKEN-1').digest('hex'),
    );
    expect(s.audits().map((a) => a.action)).toEqual([
      'identity.invitation.revoked',
      'identity.invitation.issued',
      'identity.invitation.reissued',
    ]);
    expect(JSON.stringify([s.rows(), s.audits()])).not.toContain('CANARYTOKEN');
  });

  it('reissues through the service and rechecks the real guardian release gate', async () => {
    const previousOrigin = process.env.BFF_PORTAL_ORIGIN;
    process.env.BFF_PORTAL_ORIGIN = ORIGIN;
    try {
      const s = store();
      const service = new IdentityInvitationsService(s.prisma, ports());
      await expect(
        service.reissue(ctx(), OLD, body, [], undefined),
      ).resolves.toMatchObject({
        link_shown: true,
        state: 'pending',
      });
      const guardian = store([
        oldRow({ purpose: 'guardian', relationship_id: 'rel-1' }),
      ]);
      const gate = new RelationshipReleaseGate();
      const purpose = jest.spyOn(gate, 'purpose');
      const denied = new IdentityInvitationsService(
        guardian.prisma,
        ports(),
        gate,
      );
      const admission = { method: 'POST' };
      await expect(
        denied.reissue(ctx(), OLD, body, [], admission),
      ).rejects.toMatchObject({
        status: 404,
        code: 'RELEASE.OPERATION.DISABLED',
      });
      // INV-AUTHZ-190: the purpose is checked against this request's decision.
      expect(purpose).toHaveBeenCalledWith('guardian', admission);
      expect(guardian.rows()[0]).toMatchObject({
        state: 'pending',
        version: 1,
      });
      expect(guardian.tx.identity_invitations.create).not.toHaveBeenCalled();
    } finally {
      if (previousOrigin === undefined) delete process.env.BFF_PORTAL_ORIGIN;
      else process.env.BFF_PORTAL_ORIGIN = previousOrigin;
    }
  });

  it('copies the same live guardian relationship into the replacement', async () => {
    const s = store([
      oldRow({ purpose: 'guardian', relationship_id: 'rel-1' }),
    ]);
    const binding = jest
      .spyOn(guardianBinding, 'requireGuardianInvitationBinding')
      .mockResolvedValue({
        relationshipId: 'rel-1',
        organizationId: ORG,
        learnerId: 'learner-1',
        guardianId: 'guardian-1',
      });
    const guard = jest.fn();
    await expect(run(s, { authorizeGuardian: guard })).resolves.toMatchObject({
      link_shown: true,
    });
    expect(guard).toHaveBeenCalledTimes(1);
    expect(binding).toHaveBeenCalledWith(s.prisma, {
      tenantId: TENANT,
      organizationId: ORG,
      relationshipId: 'rel-1',
      now: NOW,
    });
    expect(s.rows()[1]).toMatchObject({
      purpose: 'guardian',
      relationship_id: 'rel-1',
    });
  });

  it('rolls back if the guardian binding resolver returns a different relationship', async () => {
    const s = store([
      oldRow({ purpose: 'guardian', relationship_id: 'rel-1' }),
    ]);
    // Defensive caller check against an inconsistent dependency answer.
    jest
      .spyOn(guardianBinding, 'requireGuardianInvitationBinding')
      .mockResolvedValue({
        relationshipId: 'rel-2',
        organizationId: ORG,
        learnerId: 'learner-1',
        guardianId: 'guardian-1',
      });
    await expect(run(s)).rejects.toMatchObject({
      code: 'IDENTITY.INVITATION.NOT_ISSUED',
    });
    expect(s.rows()).toHaveLength(1);
    expect(s.rows()[0]).toMatchObject({ state: 'pending', version: 1 });
    expect(s.tx.identity_invitations.create).not.toHaveBeenCalled();
    expect(s.audits()).toHaveLength(0);
  });

  it.each(['unique', 'unavailable'])(
    'rolls back a replacement write failure (%s)',
    async (kind) => {
      const s = store();
      const failure =
        kind === 'unique'
          ? new Prisma.PrismaClientKnownRequestError('unique', {
              code: 'P2002',
              clientVersion: 'test',
            })
          : new Error('replacement write unavailable');
      s.tx.identity_invitations.create.mockRejectedValueOnce(failure);
      const answer = run(s);
      if (kind === 'unique')
        await expect(answer).rejects.toMatchObject({
          code: 'IDENTITY.INVITATION.NOT_ISSUED',
        });
      else await expect(answer).rejects.toBe(failure);
      expect(s.rows()).toHaveLength(1);
      expect(s.rows()[0]).toMatchObject({ state: 'pending', version: 1 });
      expect(s.audits()).toHaveLength(0);
    },
  );

  it('refuses a replay whose replacement is absent instead of returning a link', async () => {
    const s = store([
      oldRow({ state: 'revoked', version: 2, revoke_intent_id: INTENT }),
    ]);
    await expect(run(s)).rejects.toMatchObject({
      code: 'IDENTITY.INVITATION.CONFLICT',
    });
    expect(s.tx.identity_invitations.create).not.toHaveBeenCalled();
    expect(s.audits()).toHaveLength(0);
  });

  it('a replay of the intent answers the replacement without a link and writes nothing', async () => {
    const s = store();
    const first = await run(s);
    const before = JSON.stringify([s.rows(), s.audits()]);
    const replay = await run(s);
    expect(replay).toMatchObject({ id: first.id, link_shown: false });
    expect(replay.setup_link).toBeUndefined();
    expect(JSON.stringify([s.rows(), s.audits()])).toBe(before);
  });

  it('refuses a stale expected_version and a row that is not pending, writing nothing', async () => {
    const s = store();
    await expect(
      run(s, { body: { ...body, expected_version: 7 } }),
    ).rejects.toMatchObject({
      code: 'IDENTITY.INVITATION.CONFLICT',
    });
    const t = store([oldRow({ state: 'consumed' })]);
    await expect(run(t)).rejects.toMatchObject({
      code: 'IDENTITY.INVITATION.CONFLICT',
    });
    expect(s.rows()).toHaveLength(1);
    expect(s.rows()[0].state).toBe('pending');
    expect(t.rows()).toHaveLength(1);
  });

  it('is all or nothing: a refusal after the revoke restores the pending row', async () => {
    const s = store();
    s.tx.identity_invitations.count.mockResolvedValue(20);
    await expect(run(s)).rejects.toMatchObject({
      code: 'IDENTITY.INVITATION.QUOTA',
    });
    expect(s.rows()).toHaveLength(1);
    expect(s.rows()[0]).toMatchObject({ state: 'pending', version: 1 });
    expect(s.audits()).toHaveLength(0);
  });

  it('refuses without revoking anything when no portal origin can carry the link', async () => {
    const s = store();
    await expect(run(s, { linkOrigin: null })).rejects.toBeDefined();
    expect(s.tx.identity_invitations.updateMany).not.toHaveBeenCalled();
    expect(s.rows()[0].state).toBe('pending');
  });

  it('refuses an actor outside the invitation ceiling, writing nothing', async () => {
    const s = store();
    const p = ports({
      withinInviterCeiling: jest.fn().mockResolvedValue(false),
    });
    await expect(run(s, { ports: p })).rejects.toMatchObject({ status: 403 });
    expect(s.rows()[0].state).toBe('pending');
  });

  it('refuses when separation of duty is not clear, restoring the row', async () => {
    const s = store();
    const p = ports({
      separationOfDutyClear: jest.fn().mockResolvedValue(false),
    });
    await expect(run(s, { ports: p })).rejects.toBeDefined();
    expect(s.rows()).toHaveLength(1);
    expect(s.rows()[0].state).toBe('pending');
  });

  it('answers the same not-found for an invitation outside the actor school scope as for an unknown one', async () => {
    const s = store();
    const sibling = await run(s, { ctx: ctx(['org-2']) }).catch(
      (e: unknown) => e,
    );
    const unknown = await run(s, {
      id: '44444444-4444-4444-8444-444444444444',
    }).catch((e: unknown) => e);
    expect(sibling).toMatchObject({ code: 'RESOURCE.NOT_FOUND' });
    expect(JSON.stringify(sibling)).toBe(JSON.stringify(unknown));
    expect(s.rows()).toHaveLength(1);
  });

  it('refuses an intent already spent on a plain issue by this actor', async () => {
    const s = store([
      oldRow({ issue_intent_id: INTENT, id: 'other' }),
      oldRow(),
    ]);
    await expect(run(s)).rejects.toMatchObject({
      code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
    });
    expect(s.rows().filter((r) => r.state === 'revoked')).toHaveLength(0);
  });

  it('re-runs the guardian gate for a guardian invitation before anything is kept', async () => {
    const s = store([
      oldRow({ purpose: 'guardian', relationship_id: 'rel-1' }),
    ]);
    const denied = jest.fn(() => {
      throw new Error('guardian capability missing');
    });
    await expect(run(s, { authorizeGuardian: denied })).rejects.toThrow(
      'guardian capability missing',
    );
    expect(denied).toHaveBeenCalledTimes(1);
    expect(s.rows()[0].state).toBe('pending');
  });

  it('does not run the guardian gate for a staff invitation', async () => {
    const s = store();
    const guard = jest.fn();
    await run(s, { authorizeGuardian: guard });
    expect(guard).not.toHaveBeenCalled();
  });

  it('INV-AUTHZ-170: expired reissue inherits only the recorded setup claim through explicit lineage', async () => {
    const subjectId = '44444444-4444-4444-8444-444444444444';
    const s = store([oldRow({ expires_at: new Date('2000-01-01') })]);
    await run(s, {
      ports: ports({
        separationOfDutyClear: async () => {
          // Model a claim that committed after the earlier read but before the
          // revoke CAS: replacement must use the post-CAS locked-row read.
          s.rows()[0].setup_claim_subject_id = subjectId;
          s.rows()[0].setup_claimed_at = NOW;
          return true;
        },
      }),
    });
    expect(s.rows()[1]).toMatchObject({
      reissued_from: OLD,
      setup_claim_subject_id: subjectId,
      setup_claimed_at: NOW,
    });
    expect(s.tx.identity_invitations.findFirst).toHaveBeenCalledWith({
      where: { id: OLD, tenant_id: TENANT, organization_id: ORG },
      select: { setup_claim_subject_id: true, setup_claimed_at: true },
    });
  });

  it('a missing locked predecessor fails closed and rolls back the revoke', async () => {
    const s = store();
    await expect(
      run(s, {
        ports: ports({
          separationOfDutyClear: async () => {
            s.tx.identity_invitations.findFirst
              .mockResolvedValueOnce(null)
              .mockResolvedValueOnce(null);
            return true;
          },
        }),
      }),
    ).rejects.toThrow();
    expect(s.rows()).toHaveLength(1);
    expect(s.rows()[0].state).toBe('pending');
  });
});
