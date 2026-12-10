import { randomUUID } from 'node:crypto';
import { Prisma } from '@prisma/client';
import { asPrisma, asTx } from '../common/testing/prisma-double.spec-helper';
import { grantStoreFake, seedOperator, table, matches, TENANT_A, SCHOOL_A, OPERATOR } from '../auth/role-grants/role-grants.spec-helper';
import { hashInvitationToken, digestInvitationContact } from './identity-invitation-token.helper';
import { productionMailEnv } from '../communication/email/system-email/production-mail.spec-helper';

type Row = Record<string, unknown>;
function mutable(rows: Row[], uniques: string[][] = []) {
  const t = table(rows, uniques);
  return {
    ...t,
    updateMany: (a: { where: Row; data: Row }) => {
      const hits = rows.filter((r) => matches(r, a.where));
      hits.forEach((r) => Object.assign(r, a.data));
      return Promise.resolve({ count: hits.length });
    },
    upsert: async (a: { where: Row; update: Row; create: Row }) => {
      const hit = rows.find((r) => matches(r, a.where));
      if (hit) { Object.assign(hit, a.update); return { ...hit }; }
      return t.create({ data: a.create });
    },
    createMany: async (a: { data: Row }) => {
      await t.create({ data: a.data }); return { count: 1 };
    },
  };
}

/** Predicate-aware UNIT database, not a PostgreSQL receipt. Transactions are
 * serialised and rolled back; provider identities are separate external state. */
export function p3InvitationWorld() {
  const base = grantStoreFake();
  seedOperator(base);
  const token = 'c'.repeat(64);
  const id = randomUUID();
  const recipient = 'administrator@example.test';
  const now = new Date();
  const source = {
    id, tenant_id: TENANT_A, organization_id: SCHOOL_A, issued_by: OPERATOR,
    token_hash: hashInvitationToken(token), intended_contact_digest: digestInvitationContact(recipient),
    state: 'pending', purpose: 'staff', capability_ceiling_ref: 'ceiling:school_administrator',
    version: 1, issue_intent_id: randomUUID(), request_digest: 'test-only', relationship_id: null,
    expires_at: new Date('2031-01-01T00:00:00Z'), created_at: now, updated_at: now,
    consumed_by_subject: null, consumed_at: null, accept_intent_id: null,
  };
  const effects = mutable([]);
  const issuances = mutable([]);
  const profiles = mutable(base.profiles.rows);
  const users: Array<{ id: string; email: string; password: string }> = [];
  const store = {
    ...base, profiles,
    public_users: mutable([]),
    identity_invitations: mutable([source]),
    schools: mutable([{ id: randomUUID(), tenant_id: TENANT_A, organization_id: SCHOOL_A }]),
    tenants: mutable([{ id: TENANT_A, status: 'active', is_active: true }]),
    tenant_restrictions: mutable([]), entitlement_suspensions: mutable([]), tenant_cancellations: mutable([]),
    system_email_effects: effects, system_email_issuances: issuances,
    system_email_audit: mutable([]),
  };
  const raw = (sql: Prisma.Sql) => {
    if (sql.sql.includes('auth.users')) {
      const user = users.find((u) => sql.values.includes(u.id) || sql.values.includes(u.email));
      return Promise.resolve(user ? [{ id: user.id, email: user.email }] : []);
    }
    if (sql.sql.includes('system_email_budgets')) return Promise.resolve([{ charged_count: 1 }]);
    return Promise.resolve([]);
  };
  let queue = Promise.resolve();
  const transaction = <T>(work: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> => {
    const run = queue.then(async () => {
      const tables = Object.values(store).filter((t): t is ReturnType<typeof table> =>
        typeof t === 'object' && t !== null && 'rows' in t);
      const before = tables.map((t) => structuredClone(t.rows));
      try { return await work(asTx({ ...store, $queryRaw: raw, $executeRaw: () => Promise.resolve(1) })); }
      catch (error) {
        tables.forEach((t, i) => t.rows.splice(0, t.rows.length, ...before[i]));
        throw error;
      }
    });
    queue = run.then(() => undefined, () => undefined);
    return run;
  };
  const prisma = asPrisma({ ...store, $transaction: transaction, $queryRaw: raw, $executeRaw: () => Promise.resolve(1) });
  const provider = {
    createEmailPasswordSubject: jest.fn(async (input: { email: string; password: string }) => {
      if (users.some((u) => u.email === input.email)) throw new Error('duplicate');
      const subjectId = randomUUID();
      users.push({ id: subjectId, ...input });
      return { subjectId };
    }),
  };
  return { prisma, store, provider, users, source, token, recipient,
    env: { ...productionMailEnv(), SYSTEM_EMAIL_TEMPLATE_VERSIONS: 'identity-link-v1' },
    sourceArgs: { tenantId: TENANT_A, organizationId: SCHOOL_A, invitationId: id, contactEmail: recipient,
      token, expiresAt: source.expires_at },
    reserveTransport: async () => {
      const issuance = await issuances.create({ data: { scope_class: 'SYSTEM_IDENTITY_EMAIL',
        purpose: 'ACCOUNT_SETUP_LINK', source_id: id, generation: source.version } });
      const effect = await effects.create({ data: { scope_class: 'SYSTEM_IDENTITY_EMAIL',
        purpose: 'ACCOUNT_SETUP_LINK', issuance_id: issuance.id, state: 'RESERVED' } });
      return String(effect.id);
    },
  };
}
