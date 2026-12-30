/** Real PostgreSQL proof using unmodified production migrations, not mocked Prisma.
 * Like onboarding-invitation-reissue.postgres.integration.spec.ts, only legacy
 * prerequisite tables are fixtures. Every table/constraint/trigger under test is
 * created by the checked-in migrations. Each case rolls back its entire schema.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Pool, PoolClient } from 'pg';

const migrations = [
  '20261110124239_maintenance_completion_acceptance.sql',
  '20261110124249_asset_custody_handover.sql',
  '20261110124255_asset_ownership_transaction.sql',
  '20261110124335_stock_ledger.sql',
  '20261110124344_asset_policy_versions.sql',
  '20261110124424_58_asset_stock_journeys.sql',
  '20261110124543_59_asset_model_append_only_guards.sql',
  '20261110124602_59_accounting_policy_versions.sql',
];
const history = [
  ['stock_movements', 'STOCK.LEDGER.APPEND_ONLY'],
  ['asset_custody_events', 'ASSET.CUSTODY.APPEND_ONLY'],
  ['asset_ownership_transactions', 'ASSET.OWNERSHIP.APPEND_ONLY'],
  ['asset_class_policy_versions', 'ASSET.POLICY.APPEND_ONLY'],
  ['asset_class_approval_declarations', 'ASSET.POLICY.APPEND_ONLY'],
  ['accounting_policy_versions', 'ASSET.POLICY.APPEND_ONLY'],
  ['maintenance_completions', 'MAINTENANCE.COMPLETION.APPEND_ONLY'],
  ['maintenance_acceptances', 'append-only table maintenance_acceptances'],
];
const id = (n: number) =>
  `10000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const q = (n: number) => `'${id(n)}'`;

function ownedDatabaseUrl(): string {
  const raw = process.env.BP_ASSET_HISTORY_POSTGRES_URL;
  if (!raw) throw new Error('BP_ASSET_HISTORY_POSTGRES_URL is required');
  const url = new URL(raw);
  if (
    !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) ||
    !/^brightpath_asset_history_[a-z0-9_]+$/.test(url.pathname.slice(1))
  ) {
    throw new Error('Asset history proof requires a dedicated local database');
  }
  return raw;
}

// Fixture columns belong only to pre-existing dependencies, never the guards.
const prerequisites = `
CREATE ROLE anon NOLOGIN;
CREATE ROLE authenticated NOLOGIN;
CREATE ROLE service_role NOLOGIN BYPASSRLS;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO service_role;
CREATE TABLE tenants (id uuid PRIMARY KEY);
CREATE TABLE organizations (id uuid PRIMARY KEY, tenant_id uuid NOT NULL);
CREATE TABLE assets (id uuid PRIMARY KEY, tenant_id uuid, organization_id uuid, status text);
CREATE TABLE asset_categories (id uuid PRIMARY KEY, tenant_id uuid, organization_id uuid, asset_class_code text);
CREATE TABLE store_items (id uuid PRIMARY KEY, tenant_id uuid, organization_id uuid, unit text);
CREATE TABLE maintenance_requests (id uuid PRIMARY KEY, tenant_id uuid, status text);
CREATE TABLE purchase_requisitions (id uuid PRIMARY KEY);
INSERT INTO tenants VALUES (${q(1)});
INSERT INTO organizations VALUES (${q(2)}, ${q(1)}), (${q(3)}, ${q(1)});
INSERT INTO assets VALUES (${q(4)}, ${q(1)}, ${q(2)}, 'available');
INSERT INTO asset_categories VALUES (${q(5)}, ${q(1)}, ${q(2)}, 'ORDINARY_FURNITURE');
INSERT INTO store_items VALUES (${q(6)}, ${q(1)}, ${q(2)}, 'each');
INSERT INTO maintenance_requests VALUES (${q(7)}, ${q(1)}, 'in_progress');
`;
const seed = `
INSERT INTO stock_movements
 (id, tenant_id, organization_id, item_id, intent_id, intent_digest, movement_type, quantity, unit, reason, created_by)
 VALUES (${q(10)}, ${q(1)}, ${q(2)}, ${q(6)}, ${q(10)}, 'receipt', 'RECEIPT', 10, 'each', 'Opening', ${q(8)});
INSERT INTO stock_reservations
 (id, tenant_id, organization_id, item_id, intent_id, intent_digest, quantity, unit, reason, created_by)
 VALUES (${q(11)}, ${q(1)}, ${q(2)}, ${q(6)}, ${q(11)}, 'hold', 4, 'each', 'Hold', ${q(8)});
INSERT INTO asset_custody_handovers
 (id, tenant_id, asset_id, intent_id, intent_digest, base_custody_version, source_organization_id, destination_organization_id, created_by)
 VALUES (${q(12)}, ${q(1)}, ${q(4)}, ${q(12)}, 'handover', 1, ${q(2)}, ${q(3)}, ${q(8)});
INSERT INTO asset_custody_events
 (tenant_id, asset_id, version_no, event_type, handover_id, organization_id, created_by)
 VALUES (${q(1)}, ${q(4)}, 2, 'RELEASED', ${q(12)}, ${q(2)}, ${q(8)});
INSERT INTO asset_ownership_requests
 (id, tenant_id, asset_id, intent_id, intent_digest, from_organization_id, to_organization_id, requested_by)
 VALUES (${q(13)}, ${q(1)}, ${q(4)}, ${q(13)}, 'ownership', ${q(2)}, ${q(3)}, ${q(8)});
INSERT INTO asset_ownership_transactions
 (tenant_id, request_id, asset_id, intent_id, from_organization_id, to_organization_id, requested_by, approved_by)
 VALUES (${q(1)}, ${q(13)}, ${q(4)}, ${q(14)}, ${q(2)}, ${q(3)}, ${q(8)}, ${q(9)});
INSERT INTO asset_class_policy_versions
 (tenant_id, organization_id, category_id, class_code, version_no, measure_unit, valuation_currency,
 maintenance_rule, data_class, accounting_policy_ref, effective_from, intent_id, intent_digest, published_by)
 VALUES (${q(1)}, ${q(2)}, ${q(5)}, 'ORDINARY_FURNITURE', 1, 'each', 'KES',
 'inspect', 'business', 'policy', '2026-01-01', ${q(15)}, 'policy', ${q(8)});
INSERT INTO asset_class_approval_declarations
 (tenant_id, organization_id, class_code, version_no, approver_actors, statuses, separation_of_duties,
 offline_semantics, safety_semantics, accounting_semantics, recipe_digest, intent_id, intent_digest, declared_by)
 VALUES (${q(1)}, ${q(2)}, 'ORDINARY_FURNITURE', 1, ARRAY['inspector'], ARRAY['APPROVED'], true,
 'online', 'inspect', 'exact', 'recipe', ${q(16)}, 'declaration', ${q(8)});
INSERT INTO accounting_policy_versions
 (tenant_id, organization_id, policy_ref, version_no, method, rate, useful_life_months, rounding,
 currency, effective_from, intent_id, intent_digest, published_by)
 VALUES (${q(1)}, ${q(2)}, 'policy', 1, 'school-supplied', 0.1, 60, 'school-supplied',
 'KES', '2026-01-01', ${q(17)}, 'accounting', ${q(8)});
INSERT INTO maintenance_completions
 (tenant_id, maintenance_request_id, intent_id, intent_digest, work_order_version, performer_ref,
 performed_at, cost_amount, cost_currency, finance_ref, inspection_ref, next_due_rule, accepted_by, created_by)
 VALUES (${q(1)}, ${q(7)}, ${q(18)}, 'completion', 1, ${q(8)}, now(), 1, 'KES', 'finance', 'inspection', 'inspect', ${q(9)}, ${q(8)});
INSERT INTO maintenance_faults
 (id, tenant_id, organization_id, asset_id, risk, description, reported_by, intent_id, request_digest)
 VALUES (${q(19)}, ${q(1)}, ${q(2)}, ${q(4)}, 'LOW', 'Repair', ${q(8)}, ${q(19)}, repeat('a',64));
INSERT INTO maintenance_work_orders
 (id, tenant_id, organization_id, asset_id, fault_id, issued_by, performer_id, cost_amount, cost_currency,
 evidence_ref, state, intent_id, request_digest)
 VALUES (${q(20)}, ${q(1)}, ${q(2)}, ${q(4)}, ${q(19)}, ${q(9)}, ${q(8)}, 1, 'KES', 'evidence', 'ISSUED', ${q(20)}, repeat('b',64));
INSERT INTO maintenance_acceptances
 (tenant_id, organization_id, work_order_id, asset_id, inspector_id, safety_inspection_ref,
 condition, condition_version, custody_version, intent_id, request_digest)
 VALUES (${q(1)}, ${q(2)}, ${q(20)}, ${q(4)}, ${q(9)}, 'inspection', 'good', 1, 1, ${q(21)}, repeat('c',64));
`;

if (!process.env.BP_ASSET_HISTORY_POSTGRES_URL) {
  describe('asset-stock history PostgreSQL harness admission', () => {
    it('requires an explicitly supplied runner-owned database, without ambient fallback', () => {
      expect(ownedDatabaseUrl).toThrow(
        'BP_ASSET_HISTORY_POSTGRES_URL is required',
      );
    });
  });
}

// INV-VERIFY-014: behavioural cases register only against a real database; the
// owning runner (scripts/test-asset-stock-history-postgres.js) floors their count
// so a skip can never read as a pass.
const describePg = process.env.BP_ASSET_HISTORY_POSTGRES_URL
  ? describe
  : (_name: string, _suite: () => void): void => undefined;

describePg(
  'BP-BLUEPRINT-0754-001 BP-BLUEPRINT-0755-001 FR-017 database history',
  () => {
    let pool: Pool;
    let db: PoolClient;
    beforeAll(async () => {
      pool = new Pool({ connectionString: ownedDatabaseUrl(), max: 2 });
      db = await pool.connect();
    });
    afterAll(async () => {
      db?.release();
      await pool?.end();
    });
    beforeEach(async () => {
      const dir = process.env.MIGRATIONS_DIR;
      if (!dir) throw new Error('MIGRATIONS_DIR is required');
      await db.query('BEGIN');
      await db.query(prerequisites);
      for (const file of migrations)
        await db.query(readFileSync(join(dir, file), 'utf8'));
      await db.query(seed);
    });
    afterEach(async () => {
      await db.query('ROLLBACK');
    });

    for (const [table, message] of history) {
      for (const operation of ['UPDATE', 'DELETE']) {
        it(`FR-017 ${table} rejects ${operation} even for the table owner and retains its row`, async () => {
          const before = await db.query(
            `SELECT to_jsonb(t) AS row FROM ${table} t`,
          );
          expect(before.rows).toHaveLength(1);
          await db.query('SAVEPOINT attempt');
          await expect(
            db.query(
              operation === 'UPDATE'
                ? `UPDATE ${table} SET id = id`
                : `DELETE FROM ${table}`,
            ),
          ).rejects.toThrow(message);
          await db.query('ROLLBACK TO SAVEPOINT attempt');
          expect(
            (await db.query(`SELECT to_jsonb(t) AS row FROM ${table} t`)).rows,
          ).toEqual(before.rows);
        });
      }
      it(`FR-017 ${table} keeps RLS and denies UPDATE/DELETE to both client roles`, async () => {
        expect(
          (
            await db.query(
              'SELECT relrowsecurity FROM pg_class WHERE oid = $1::regclass',
              [table],
            )
          ).rows,
        ).toEqual([{ relrowsecurity: true }]);
        for (const role of ['anon', 'authenticated']) {
          expect(
            (
              await db.query(
                `SELECT has_table_privilege($1, $2, 'UPDATE') AS update,
          has_table_privilege($1, $2, 'DELETE') AS delete`,
                [role, table],
              )
            ).rows,
          ).toEqual([{ update: false, delete: false }]);
        }
      });
    }

    const resolve = (state: string, version: number, expected = 1) =>
      db.query(
        `
    UPDATE stock_reservations SET state = $1, state_version = $2,
      resolved_by = $3, resolved_at = now(), resolution_intent_id = $4,
      consumed_movement_id = CASE WHEN $1 = 'CONSUMED' THEN $5::uuid ELSE NULL END
    WHERE id = $6 AND state = 'HELD' AND state_version = $7 RETURNING state, state_version`,
        [state, version, id(8), id(22), id(10), id(11), expected],
      );

    for (const state of ['RELEASED', 'CONSUMED']) {
      it(`FR-017 HELD -> ${state} succeeds once; stale CAS cannot count it again`, async () => {
        expect((await resolve(state, 2)).rows).toEqual([
          { state, state_version: 2 },
        ]);
        expect((await resolve(state, 2)).rowCount).toBe(0);
        expect(
          (
            await db.query(
              "SELECT count(*)::int AS held FROM stock_reservations WHERE state = 'HELD'",
            )
          ).rows,
        ).toEqual([{ held: 0 }]);
        await expect(
          db.query(
            `UPDATE stock_reservations SET state = 'HELD', state_version = 3,
        resolved_by = NULL, resolved_at = NULL, resolution_intent_id = NULL,
        consumed_movement_id = NULL WHERE id = $1`,
            [id(11)],
          ),
        ).rejects.toThrow('STOCK.RESERVATION.TERMINAL');
      });
    }
    it('FR-017 refuses resolution without advancing state_version', async () => {
      await expect(resolve('RELEASED', 1)).rejects.toThrow(
        'STOCK.RESERVATION.STALE',
      );
    });
    it('FR-017 refuses HELD -> HELD even with an advanced version', async () => {
      await expect(
        db.query(
          'UPDATE stock_reservations SET state_version = 2 WHERE id = $1',
          [id(11)],
        ),
      ).rejects.toThrow('STOCK.RESERVATION.TRANSITION');
    });
    it('FR-017 CHECK refuses unknown initial reservation states', async () => {
      await expect(
        db.query(
          `INSERT INTO stock_reservations
      (tenant_id, organization_id, item_id, intent_id, intent_digest, quantity, unit, reason, created_by, state,
       resolved_by, resolved_at, resolution_intent_id)
      VALUES ($1, $2, $3, $4, 'invalid', 1, 'each', 'Hold', $5, 'INVALID', $5, now(), $4)`,
          [id(1), id(2), id(6), id(23), id(8)],
        ),
      ).rejects.toThrow('stock_reservations_state_check');
    });
  },
);
