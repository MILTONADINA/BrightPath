/**
 * Test fixture (feature 34): an in-memory stand-in for the custody control
 * plane that enforces the same uniqueness the migration declares
 * (UNIQUE (run_id), UNIQUE (claim, evidence_digest)) and rolls back a failed
 * transaction, so convergence and atomicity are exercised, not assumed.
 */
import { liveOperatorReads } from '../../auth/live-operator.spec-helper';
import { LEGACY_CREDENTIAL_COLUMNS } from './legacy-credential.helper';

type Row = Record<string, unknown> & { id: string; created_at: Date };

/** The operator every custody spec runs as. */
const CUSTODY_OPERATOR = '99999999-2222-4333-8444-555555555555';

export interface CustodyFakeDb extends ReturnType<typeof liveOperatorReads> {
  receipts: Row[];
  audits: Record<string, unknown>[];
  operatorRoles: string[][];
  user_roles: { findMany: jest.Mock };
  custody_evidence_receipts: { create: jest.Mock; findFirst: jest.Mock };
  session_custody_audit_events: { create: jest.Mock };
  $transaction: jest.Mock;
  $queryRaw: jest.Mock;
}

/** `rolesPerCall`: role lists returned by successive authority rechecks; the last repeats. */
export function custodyFakeDb(
  rolesPerCall: string[][] = [['platform_admin']],
): CustodyFakeDb {
  const receipts: Row[] = [];
  const audits: Record<string, unknown>[] = [];
  let call = 0;
  const db: CustodyFakeDb = {
    // INV-AUTHZ-350: the role row counts only with a live operator grant.
    ...liveOperatorReads(CUSTODY_OPERATOR),
    receipts,
    audits,
    operatorRoles: rolesPerCall,
    user_roles: {
      findMany: jest.fn(() => {
        const roles = rolesPerCall[Math.min(call, rolesPerCall.length - 1)];
        call += 1;
        return Promise.resolve(roles.map((role) => ({ role })));
      }),
    },
    custody_evidence_receipts: {
      create: jest.fn(({ data }: { data: Record<string, unknown> }) => {
        const clash = receipts.some(
          (r) =>
            r.run_id === data.run_id ||
            (r.claim === data.claim &&
              r.evidence_digest === data.evidence_digest),
        );
        if (clash)
          return Promise.reject(
            Object.assign(new Error('unique violation'), { code: 'P2002' }),
          );
        const row: Row = {
          id: `rec-${receipts.length + 1}`,
          created_at: new Date(),
          ...data,
        };
        receipts.push(row);
        return Promise.resolve(row);
      }),
      findFirst: jest.fn(
        ({ where }: { where: { OR: Record<string, unknown>[] } }) => {
          return Promise.resolve(
            receipts.find((r) =>
              where.OR.some((c) =>
                Object.entries(c).every(([k, v]) => r[k] === v),
              ),
            ) ?? null,
          );
        },
      ),
    },
    session_custody_audit_events: {
      create: jest.fn(({ data }: { data: Record<string, unknown> }) => {
        audits.push(data);
        return Promise.resolve(data);
      }),
    },
    $transaction: jest.fn(async (fn: (tx: unknown) => Promise<unknown>) => {
      const before = { r: receipts.length, a: audits.length };
      try {
        return await fn(db);
      } catch (error) {
        receipts.length = before.r;
        audits.length = before.a;
        throw error;
      }
    }),
    $queryRaw: jest.fn((strings: TemplateStringsArray) => {
      const sql = strings.join('?');
      if (sql.includes('information_schema.columns')) {
        return Promise.resolve(
          LEGACY_CREDENTIAL_COLUMNS.map((c) => ({
            column_name: c.column,
          })),
        );
      }
      if (sql.includes('column_privileges')) {
        return Promise.resolve([
          {
            column_name: LEGACY_CREDENTIAL_COLUMNS[0].column,
            grantee: 'postgres',
            privilege_type: 'SELECT',
          },
        ]);
      }
      if (sql.includes('pg_class')) return Promise.resolve([{ enabled: true }]);
      return Promise.resolve([{ n: BigInt(3) }]);
    }),
  };
  return db;
}

/** Everything the fake persisted, as one string (for "never stored" checks). */
export function persisted(db: CustodyFakeDb): string {
  return JSON.stringify(
    { receipts: db.receipts, audits: db.audits },
    (_k, v: unknown) => (typeof v === 'bigint' ? v.toString() : v),
  );
}
