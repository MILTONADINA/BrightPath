/* eslint-disable @typescript-eslint/require-await -- fakes mimic async IO boundaries */
import type { PrismaService } from '../prisma/prisma.service';
import {
  type AuthorizationSnapshot,
  buildAuthorizationSnapshot,
} from './authorization-snapshot.helper';
import { AuthorizationSnapshotService } from './authorization-snapshot.service';

/**
 * Stateful in-memory stand-in for ONLY the database boundary used by the
 * identity ceremonies (effect ledger, identity_links, repair cases, intake
 * rows, session fence). Services under test run for real on top of it.
 */
export interface LinkRow {
  id: string;
  tenant: string;
  principal: string;
  provider: string;
  subject: string;
  state: 'active' | 'unlinked';
}

export function createIdentityDb(
  users: Array<{ id: string; tenant_id: string }> = [],
) {
  const db = {
    links: [] as LinkRow[],
    cases: [] as Array<{
      id: string;
      tenant: string;
      source: string;
      reviewer: string;
      moves: unknown;
    }>,
    intakes: [] as Array<{
      id: string;
      tenant: string;
      school: string;
      contact: string;
      dup: boolean;
    }>,
    effects: new Map<string, { digest: string; ref: string | null }>(),
    fenced: [] as string[],
    otherSql: [] as string[],
    seq: 0,
    txOpened: 0,
  };
  const nextId = (p: string) => `${p}${++db.seq}`;
  const tx = {
    public_users: {
      findFirst: async (a: { where: { id: string; tenant_id?: string } }) => {
        const u = users.find(
          (x) =>
            x.id === a.where.id &&
            (a.where.tenant_id === undefined ||
              x.tenant_id === a.where.tenant_id),
        );
        return u
          ? {
              id: u.id,
              tenant_id: u.tenant_id,
              status: 'active',
              deleted_at: null,
            }
          : null;
      },
    },
    audit_logs: { create: async () => ({}) },
    $queryRaw: async (sql: {
      strings: readonly string[];
      values: unknown[];
    }) => {
      const t = sql.strings.join('?');
      const v = sql.values.map(String);
      if (t.includes('auth_ceremony_effects')) {
        if (t.includes('INSERT')) {
          const k = v.slice(0, 4).join('|');
          if (db.effects.has(k)) return [];
          db.effects.set(k, { digest: v[4], ref: null });
          return [{ id: 'e' }];
        }
        if (t.includes('UPDATE')) {
          const e = db.effects.get(v.slice(1, 5).join('|'));
          if (e && e.ref === null) e.ref = v[0];
          return [];
        }
        const e = db.effects.get(v.slice(0, 4).join('|'));
        return e ? [{ effect_digest: e.digest, result_ref: e.ref }] : [];
      }
      if (t.includes('INSERT INTO public.identity_links')) {
        const row: LinkRow = {
          id: nextId('link'),
          tenant: v[0],
          principal: v[1],
          provider: v[2],
          subject: v[3],
          state: 'active',
        };
        db.links.push(row);
        return [{ id: row.id }];
      }
      if (t.includes('UPDATE public.identity_links')) {
        const l = db.links.find(
          (x) =>
            x.id === v[0] &&
            x.tenant === v[1] &&
            x.principal === v[2] &&
            x.state === 'active',
        );
        if (l) l.state = 'unlinked';
        return [];
      }
      if (
        t.includes('FROM public.identity_links') &&
        t.includes('provider_subject')
      ) {
        return db.links
          .filter(
            (l) =>
              l.provider === v[0] && l.subject === v[1] && l.state === 'active',
          )
          .map((l) => ({ principal_id: l.principal }));
      }
      if (t.includes('FROM public.identity_links')) {
        return db.links
          .filter(
            (l) =>
              l.tenant === v[0] &&
              l.state === 'active' &&
              (l.principal === v[1] || l.id === v[2]),
          )
          .map((l) => ({ id: l.id, principal_id: l.principal }));
      }
      if (t.includes('bff_revoke_all')) {
        db.fenced.push(v[0]);
        return [{ epoch: db.fenced.length }];
      }
      if (t.includes('INSERT INTO public.identity_repair_cases')) {
        const id = nextId('case');
        db.cases.push({
          id,
          tenant: v[0],
          source: v[1],
          reviewer: v[2],
          moves: JSON.parse(v[4]),
        });
        return [{ id }];
      }
      if (t.includes('SELECT id FROM public.applications_intake')) {
        return db.intakes
          .filter(
            (i) => i.tenant === v[0] && i.school === v[1] && i.contact === v[2],
          )
          .map((i) => ({ id: i.id }));
      }
      if (t.includes('INSERT INTO public.applications_intake')) {
        const id = nextId('app');
        // values: tenant, school, intent, period, given, family, dob, email, digest, locale, dup, by
        db.intakes.push({
          id,
          tenant: v[0],
          school: v[1],
          contact: v[8],
          dup: v[10] === 'true',
        });
        return [{ id }];
      }
      db.otherSql.push(t);
      return [];
    },
  };
  const prisma = {
    ...tx,
    tenants: {
      findFirst: async () => ({
        status: 'active',
        subscription_status: 'active',
      }),
    },
    $transaction: async (fn: (t: unknown) => unknown) => {
      db.txOpened += 1;
      return fn(tx);
    },
  } as unknown as PrismaService;
  return { db, prisma, authz: new AuthorizationSnapshotService(prisma) };
}

export const T1 = '10000000-0000-4000-8000-0000000000a1';
export const T2 = '10000000-0000-4000-8000-0000000000a2';
export const SCH = '20000000-0000-4000-8000-0000000000a1';
export const P1 = '30000000-0000-4000-8000-0000000000a1';
export const P2 = '30000000-0000-4000-8000-0000000000a2';
export const REV = '30000000-0000-4000-8000-0000000000a3';

/** Snapshot built from live-source answers; grants are test input. */
export function snapshotFor(
  subjectId: string,
  grants: string[],
  o: {
    tenant?: string;
    assurance?: 'aal1' | 'aal2';
    leaf?: string | null;
    revoked?: boolean;
  } = {},
): Promise<AuthorizationSnapshot> {
  return buildAuthorizationSnapshot(
    {
      user: async () => ({ active: true, tenantId: o.tenant ?? T1 }),
      tenant: async () => ({ active: true, subscriptionActive: true }),
      grants: async () => grants,
      revoked: async () => o.revoked === true,
    },
    {
      subjectId,
      assurance: o.assurance ?? 'aal2',
      leafSchoolId: o.leaf === undefined ? SCH : o.leaf,
    },
  );
}

/** Provider IO boundary: single-use proofs map to provider subjects. */
export function proofProvider(proofs: Record<string, string>, outage = false) {
  const spent = new Set<string>();
  const calls: string[] = [];
  return {
    calls,
    verifyIdentityProof: async (
      _s: string,
      provider: string,
      proof: string,
    ) => {
      calls.push(proof);
      if (outage) return { kind: 'unavailable' as const };
      if (spent.has(proof) || !(proof in proofs))
        return { kind: 'rejected' as const };
      spent.add(proof);
      return {
        kind: 'ok' as const,
        value: { providerSubject: `${provider}:${proofs[proof]}` },
      };
    },
  };
}
