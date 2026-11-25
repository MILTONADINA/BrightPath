import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * Feature 59 FR-017 (features/feature-59-asset-stock-model.md):
 * `stock_movements`, `asset_custody_events`, `asset_ownership_transactions`,
 * the policy-version tables and the maintenance acceptance table are
 * append-only AT THE DATABASE LAYER (a BEFORE UPDATE OR DELETE trigger that
 * raises, and no UPDATE/DELETE grant to any client role), and a reservation
 * moves only HELD -> RELEASED or HELD -> CONSUMED (CHECK plus compare-and-set on
 * `state_version`).
 *
 * This is the host half: it applies the checked-in migrations unmodified to an
 * in-process PostgreSQL (PGlite) and drives the real triggers, grants and CAS
 * guard. The canonical backend receipt mounts only backend/ (INV-VERIFY-010), so
 * reading supabase/migrations belongs in a *.repo-contract.test.ts run by gate
 * [84] (INV-VERIFY-097). The in-mount reservation CAS half stays in
 * FR-017.stock-reservation-cas.spec.ts.
 *
 * PGlite runs in a child process because jest cannot load it
 * (see fr-017-pglite-runner.mjs).
 */

const REPO_ROOT = join(__dirname, '../../..');
// The in-process PostgreSQL boots and applies eight migrations once per run.
jest.setTimeout(180_000);

const MIGRATIONS = join(REPO_ROOT, 'supabase/migrations');
const BACKEND = join(__dirname, '../..');
const RUNNER = join(__dirname, 'fr-017-pglite-runner.mjs');

const FILES = [
  '20261110124239_maintenance_completion_acceptance.sql',
  '20261110124249_asset_custody_handover.sql',
  '20261110124255_asset_ownership_transaction.sql',
  '20261110124335_stock_ledger.sql',
  '20261110124344_asset_policy_versions.sql',
  '20261110124424_58_asset_stock_journeys.sql',
  '20261110124543_59_asset_model_append_only_guards.sql',
  '20261110124602_59_accounting_policy_versions.sql',
];

/** Tables the specification names, plus the policy/declaration siblings. */
const HISTORY: ReadonlyArray<[table: string, message: string]> = [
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

/** Only pre-existing dependencies are fixtures; every guarded table and
 *  function under test is created by the checked-in migrations. */
const PREREQUISITES = `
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

const SEED = `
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

type Step = { sql: string } | { values: unknown[]; sql: string };
type Result = { rows?: Array<Record<string, unknown>>; error?: string };

function database(steps: Step[]): Result[] {
  return JSON.parse(
    execFileSync(process.execPath, [RUNNER], {
      input: JSON.stringify(steps),
      cwd: BACKEND,
    }).toString(),
  ) as Result[];
}

function refusal(result: Result | undefined): string {
  return result?.error ?? '';
}

function count(result: Result | undefined): number {
  return Number((result?.rows ?? [{}])[0]?.n);
}

describe('feature 59 FR-017 append-only history and reservation CAS at the database layer', () => {
  it('BP-BLUEPRINT-0754-001 BP-BLUEPRINT-0755-001 FR-017: the checked-in migrations make the five history tables append-only for UPDATE, DELETE and TRUNCATE with no UPDATE/DELETE grant to a client role, and move a reservation only HELD -> RELEASED or HELD -> CONSUMED by compare-and-set on state_version', () => {
    const setup: Step[] = [
      { sql: PREREQUISITES },
      ...FILES.map((file) => ({
        sql: readFileSync(join(MIGRATIONS, file), 'utf8'),
      })),
      { sql: SEED },
    ];
    const steps: Step[] = [...setup];

    // Append-only trigger + grants for every history table.
    for (const [table] of HISTORY) {
      steps.push({ sql: `SELECT count(*)::int AS n FROM ${table}` });
      steps.push({ sql: `UPDATE ${table} SET tenant_id = tenant_id` });
      steps.push({ sql: `DELETE FROM ${table}` });
      steps.push({ sql: `TRUNCATE ${table}` });
      steps.push({ sql: `SELECT count(*)::int AS n FROM ${table}` });
      steps.push({
        sql: `SELECT has_table_privilege('anon', '${table}', 'UPDATE') AS anon_update,
          has_table_privilege('anon', '${table}', 'DELETE') AS anon_delete,
          has_table_privilege('authenticated', '${table}', 'UPDATE') AS auth_update,
          has_table_privilege('authenticated', '${table}', 'DELETE') AS auth_delete`,
      });
    }

    const resolve = (state: string, version: number, expected = 1): Step => ({
      sql: `UPDATE stock_reservations SET state = '${state}', state_version = ${version},
        resolved_by = ${q(8)}, resolved_at = now(), resolution_intent_id = ${q(22)},
        consumed_movement_id = CASE WHEN '${state}' = 'CONSUMED' THEN ${q(10)}::uuid ELSE NULL END
        WHERE id = ${q(11)} AND state = 'HELD' AND state_version = ${expected}
        RETURNING state, state_version`,
    });

    steps.push({
      // A HELD row whose state_version does not advance is refused by the guard.
      sql: `UPDATE stock_reservations SET state = 'RELEASED', state_version = 1,
        resolved_by = ${q(8)}, resolved_at = now(), resolution_intent_id = ${q(23)}
        WHERE id = ${q(11)} AND state = 'HELD' AND state_version = 1`,
    });
    steps.push(resolve('RELEASED', 2));
    steps.push(resolve('RELEASED', 2));
    steps.push({
      sql: `UPDATE stock_reservations SET state = 'HELD', state_version = 3 WHERE id = ${q(11)}`,
    });
    steps.push({
      sql: `INSERT INTO stock_reservations
        (tenant_id, organization_id, item_id, intent_id, intent_digest, quantity, unit, reason, created_by,
         state, resolved_by, resolved_at, resolution_intent_id)
        VALUES (${q(1)}, ${q(2)}, ${q(6)}, ${q(23)}, 'invalid', 1, 'each', 'Hold', ${q(8)}, 'INVALID', ${q(8)}, now(), ${q(23)})`,
    });

    const out = database(steps);
    const failures = setup
      .map((step, index) =>
        out[index]?.error ? `${index}: ${String(out[index].error)}` : null,
      )
      .filter(Boolean);
    expect(failures).toEqual([]);

    let cursor = setup.length;
    for (const [table, message] of HISTORY) {
      expect({ table, before: count(out[cursor]) }).toEqual({
        table,
        before: 1,
      });
      expect({ table, update: refusal(out[cursor + 1]) }).toMatchObject({
        table,
        update: expect.stringContaining(message),
      });
      expect({ table, remove: refusal(out[cursor + 2]) }).toMatchObject({
        table,
        remove: expect.stringContaining(message),
      });
      // TRUNCATE is refused either by the table's own guard trigger or, where a
      // foreign key protects the table first, by PostgreSQL itself.
      expect(refusal(out[cursor + 3])).toMatch(
        /APPEND_ONLY|foreign key constraint/,
      );
      expect({ table, after: count(out[cursor + 4]) }).toEqual({
        table,
        after: 1,
      });
      expect(out[cursor + 5]?.rows).toEqual([
        {
          anon_update: false,
          anon_delete: false,
          auth_update: false,
          auth_delete: false,
        },
      ]);
      cursor += 6;
    }

    // A HELD row whose state_version does not advance is refused by the guard.
    expect(refusal(out[cursor])).toContain('STOCK.RESERVATION.STALE');
    // HELD -> RELEASED advances state_version exactly once...
    expect(out[cursor + 1]?.rows).toEqual([
      { state: 'RELEASED', state_version: 2 },
    ]);
    // ...a stale compare-and-set cannot count the same reservation again...
    expect(out[cursor + 2]?.rows).toEqual([]);
    // ...a terminal state cannot be rewritten...
    expect(refusal(out[cursor + 3])).toContain('STOCK.RESERVATION.TERMINAL');
    // A state outside HELD/RELEASED/CONSUMED never enters the ledger.
    expect(refusal(out[cursor + 4])).toContain(
      'stock_reservations_state_check',
    );
  });
});
