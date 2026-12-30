import { auditFactsTableFake } from '../audit/integrity/testing/audit-facts.spec-helper';
import { ErrorCode } from '../common/errors/error-codes';
import { IdentityInvitationsService } from './identity-invitations.service';
import type { PrismaService } from '../prisma/prisma.service';
import { UNCONFIGURED_INVITATION_PORTS } from './identity-invitation.ports';

/*
 * PREFLIGHT G4.3 (BP-INVITATION-REVOKE-001): the revoke intent is ZERO_OR_ONE.
 * The store below is a shared, stateful stand-in for PostgreSQL: every call
 * yields to the event loop so concurrent requests really interleave, the
 * compare-and-set is atomic, and pg_advisory_xact_lock is a per-key mutex held
 * until the owning transaction settles. Two services built on the same store
 * stand for two serverless instances.
 */

type Invitation = {
  id: string;
  tenant_id: string;
  organization_id: string;
  capability_ceiling_ref: string;
  state: string;
  expires_at: Date;
  version: number;
  revoke_intent_id: string | null;
};

type FindWhere = {
  tenant_id: string;
  id?: string;
  revoke_intent_id?: string;
  NOT?: { id: string };
};

const NOW = new Date('2026-11-26T09:00:00.000Z');
const TENANT = '11111111-1111-4111-8111-111111111111';
const INTENT = '99999999-9999-4999-8999-999999999999';
const ctx = {
  tenantId: TENANT,
  actorUserId: '88888888-8888-4888-8888-888888888888',
  scope: { tenantWide: true, organizationIds: [] },
  now: NOW,
};

const tick = () => new Promise<void>((done) => setImmediate(done));

function createStore(ids: string[]) {
  const invitations = new Map<string, Invitation>(
    ids.map((id) => [
      id,
      {
        id,
        tenant_id: TENANT,
        organization_id: 'org-1',
        capability_ceiling_ref: 'ceiling:teacher',
        state: 'pending',
        expires_at: NOW,
        version: 3,
        revoke_intent_id: null,
      },
    ]),
  );
  const audits: unknown[] = [];
  const locks = new Map<string, Promise<void>>();

  const tx = (held: Array<() => void>) => ({
    $executeRaw: async (sql: { values: unknown[] }) => {
      const key = String(sql.values[0]);
      const prior = locks.get(key) ?? Promise.resolve();
      let release!: () => void;
      const mine = new Promise<void>((done) => (release = done));
      locks.set(
        key,
        prior.then(() => mine),
      );
      held.push(release);
      await prior;
      return 1;
    },
    identity_invitations: {
      findFirst: async ({ where }: { where: FindWhere }) => {
        await tick();
        const row = [...invitations.values()].find(
          (r) =>
            r.tenant_id === where.tenant_id &&
            (where.id === undefined || r.id === where.id) &&
            (where.revoke_intent_id === undefined ||
              r.revoke_intent_id === where.revoke_intent_id) &&
            (where.NOT === undefined || r.id !== where.NOT.id),
        );
        return row ? { ...row } : null;
      },
      updateMany: async ({
        where,
        data,
      }: {
        where: { id: string; state: string; version: number };
        data: Partial<Invitation>;
      }) => {
        await tick();
        const row = invitations.get(where.id);
        if (
          !row ||
          row.state !== where.state ||
          row.version !== where.version
        ) {
          return { count: 0 };
        }
        Object.assign(row, data);
        return { count: 1 };
      },
    },
    ...auditFactsTableFake(),
    audit_logs: {
      create: async (args: unknown) => {
        await tick();
        audits.push(args);
        return {};
      },
    },
  });

  const prisma = {
    // Denials persist outside the transaction; `audits` still counts effects.
    ...auditFactsTableFake(),
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
    $transaction: async (
      fn: (t: ReturnType<typeof tx>) => Promise<unknown>,
    ) => {
      const held: Array<() => void> = [];
      try {
        return await fn(tx(held));
      } finally {
        held.forEach((release) => release());
      }
    },
  };
  const instance = () =>
    new IdentityInvitationsService(prisma as PrismaService, {
      ...UNCONFIGURED_INVITATION_PORTS,
      withinInviterCeiling: ({ capabilityCeilingRef }) =>
        Promise.resolve(capabilityCeilingRef === 'ceiling:teacher'),
    });
  return { invitations, audits, instance };
}

const body = { intent_id: INTENT, expected_version: 3 };

describe('PREFLIGHT G4.3 BP-INVITATION-REVOKE-001 durable revoke intent', () => {
  it('two concurrent requests with one intent revoke once and both receive the original outcome', async () => {
    const store = createStore(['inv-1']);
    const [a, b] = await Promise.allSettled([
      store.instance().revoke(ctx, 'inv-1', body),
      store.instance().revoke(ctx, 'inv-1', body),
    ]);
    const original = {
      id: 'inv-1',
      state: 'revoked',
      expires_at: NOW.toISOString(),
      version: 4,
    };
    expect(a).toEqual({ status: 'fulfilled', value: original });
    expect(b).toEqual({ status: 'fulfilled', value: original });
    expect(store.audits).toHaveLength(1);
    expect(store.invitations.get('inv-1')).toMatchObject({
      state: 'revoked',
      version: 4,
    });
  });

  it('a retry on a new service instance replays the committed outcome without a second effect', async () => {
    const store = createStore(['inv-1']);
    const first = await store.instance().revoke(ctx, 'inv-1', body);
    const retried = await store.instance().revoke(ctx, 'inv-1', body);
    expect(retried).toEqual(first);
    expect(store.audits).toHaveLength(1);
  });

  it('the same intent sent for a different invitation is refused and revokes nothing', async () => {
    const store = createStore(['inv-1', 'inv-2']);
    await store.instance().revoke(ctx, 'inv-1', body);
    await expect(
      store.instance().revoke(ctx, 'inv-2', body),
    ).rejects.toMatchObject({
      code: ErrorCode.IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST,
    });
    expect(store.invitations.get('inv-2')).toMatchObject({
      state: 'pending',
      version: 3,
      revoke_intent_id: null,
    });
    expect(store.audits).toHaveLength(1);
  });

  it('a different intent racing the same invitation still loses the compare-and-set', async () => {
    const store = createStore(['inv-1']);
    const results = await Promise.allSettled([
      store.instance().revoke(ctx, 'inv-1', body),
      store.instance().revoke(ctx, 'inv-1', {
        ...body,
        intent_id: '77777777-7777-4777-8777-777777777777',
      }),
    ]);
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    expect(results.find((r) => r.status === 'rejected')).toMatchObject({
      reason: { code: ErrorCode.IDENTITY_INVITATION_CONFLICT },
    });
    expect(store.audits).toHaveLength(1);
  });
});
