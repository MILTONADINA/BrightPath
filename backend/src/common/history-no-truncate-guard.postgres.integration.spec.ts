/**
 * Gate [73] verifier part 5, INV-TENANCY-030 / feature 14 FR-015: every
 * append-only history table refuses TRUNCATE. TRUNCATE fires no row trigger,
 * so the BEFORE UPDATE OR DELETE guards alone let a table lose every row at
 * once; 20261127020000_gate73_history_no_truncate_guards.sql adds one BEFORE
 * TRUNCATE statement trigger per table. Runs against the runner-owned
 * PostgreSQL database carrying the whole migration chain; every TRUNCATE runs in
 * a transaction that rolls back.
 */
import type { Pool } from 'pg';
import {
  describeGuardedHistory,
  inRollback,
  openPool,
  refusalOf,
  registerAdmissionCase,
} from './guarded-history-postgres.spec-helper';

const GUARD_FUNCTION = 'bp_history_no_truncate_guard';

/** The twelve append-only tables of 20261127010000 (the CTO decision). */
const TWELVE = [
  'activity_results',
  'alumni_regulator_correction_receipts',
  'asset_receipts',
  'assignment_result_reads',
  'export_disclosure_receipts',
  'finance_payment_dispute_events',
  'grade_conflicts',
  'grade_reviews',
  'university_exam_mark_entries',
  'university_exam_result_approvals',
  'university_exam_result_decisions',
  'webhook_mutation_intents',
];

/** The other reviewed append-only history tables that lacked a TRUNCATE guard. */
const REVIEWED = [
  'audit_chain_checkpoints',
  'audit_disclosure_receipts',
  'audit_export_snapshots',
  'audit_tombstones',
  'audit_verification_runs',
  'activity_result_versions',
  'asset_receipt_lines',
  'asset_scan_results',
  'collection_settlements',
  'conduct_hearing_receipts',
  'control_plane_audit_facts',
  'custody_evidence_receipts',
  'enrolment_exits',
  'leave_balance_ledger',
  'ledger_adjustments',
  'ledger_allocations',
  'ledger_correction_decisions',
  'ledger_corrections',
  'ledger_settlements',
  'membership_end_events',
  'payroll_settlements',
  'placement_result_appeals',
  'platform_audit_log',
  'provider_settlements',
  'release_labels',
  'rights_receipts',
  'session_custody_audit_events',
  'system_email_audit',
  'transcript_award_decisions',
  'transcript_award_projections',
  'transcript_award_rules',
  'transcript_custody_records',
  'transcript_delivery_records',
  'transcript_disclosure_grants',
  'transcript_disclosure_policies',
  'transcript_download_capabilities',
  'transcript_fee_obligations',
  'transcript_issuer_key_events',
  'transcript_issuer_keys',
  'transcript_issuer_schemas',
  'transcript_label_records',
  'transcript_request_selections',
  // 20261128103000_clinic_visit_erasure_restriction: clinic visit history is guarded too.
  'clinic_visit_intents',
  'clinic_visit_versions',
  // 20261229200200 and 20261229200600: governed alumni evidence and the wire
  // prerequisite records are append-only.
  'alumni_evidence_publications',
  'alumni_evidence_submissions',
  'alumni_wire_prerequisites',
];

/** The two pre-existing (baseline-population) append-only history tables. */
const PRE_EXISTING = ['attendance_session_marks', 'audit_logs'];

const ALL = [...TWELVE, ...REVIEWED, ...PRE_EXISTING].sort();

registerAdmissionCase('history TRUNCATE guard');

describeGuardedHistory(
  'gate 73 verifier part 5: append-only history refuses TRUNCATE (feature 14 FR-015)',
  () => {
    let pool: Pool;
    beforeAll(() => {
      pool = openPool();
    });
    afterAll(async () => {
      await pool.end();
    });

    it('the guard function exists exactly on these 61 tables, as an enabled BEFORE TRUNCATE statement trigger', async () => {
      const { rows } = await pool.query<{
        table: string;
        tgname: string;
        tgtype: number;
        tgenabled: string;
      }>(
        `SELECT c.relname AS table, t.tgname, t.tgtype, t.tgenabled
           FROM pg_trigger t
           JOIN pg_class c ON c.oid = t.tgrelid
           JOIN pg_proc p ON p.oid = t.tgfoid
          WHERE NOT t.tgisinternal AND p.proname = $1
          ORDER BY c.relname`,
        [GUARD_FUNCTION],
      );
      expect(ALL).toHaveLength(61);
      expect(rows.map((r) => r.table)).toEqual(ALL);
      for (const r of rows) {
        expect(r.tgname).toBe(`${r.table}_no_truncate`);
        // tgtype bits: 1 ROW, 2 BEFORE, 32 TRUNCATE; a statement trigger has no ROW bit.
        expect(r.tgtype).toBe(2 | 32);
        expect(r.tgenabled).toBe('O');
      }
    });

    it('the guard function pins its search path and no client role may execute it', async () => {
      const { rows } = await pool.query<{
        config: string[] | null;
        anon: boolean;
        authenticated: boolean;
        public_execute: boolean;
      }>(
        `SELECT p.proconfig AS config,
                has_function_privilege('anon', p.oid, 'EXECUTE') AS anon,
                has_function_privilege('authenticated', p.oid, 'EXECUTE') AS authenticated,
                (p.proacl IS NULL OR EXISTS (
                  SELECT 1 FROM aclexplode(p.proacl) a
                   WHERE a.grantee = 0 AND a.privilege_type = 'EXECUTE')) AS public_execute
           FROM pg_proc p WHERE p.proname = $1`,
        [GUARD_FUNCTION],
      );
      expect(rows).toEqual([
        {
          config: ['search_path=""'],
          anon: false,
          authenticated: false,
          public_execute: false,
        },
      ]);
    });

    // CASCADE: several of these tables are referenced by foreign keys, and a plain
    // TRUNCATE of those stops at the reference check before any trigger runs.
    // CASCADE is the form that would erase them; the named table's guard fires first.
    it.each(ALL)(
      'refuses TRUNCATE ... CASCADE of %s with check_violation',
      (table) =>
        inRollback(pool, async (db) => {
          expect(
            await refusalOf(db, `TRUNCATE public.${table} CASCADE`),
          ).toEqual({
            message: `${table}.append_only`,
            code: '23514',
            detail: 'truncate_refused',
          });
        }),
    );

    it('the guard is what refuses: with the trigger disabled the same TRUNCATE succeeds (rolled back)', () =>
      inRollback(pool, async (db) => {
        await db.query(
          'ALTER TABLE public.grade_reviews DISABLE TRIGGER grade_reviews_no_truncate',
        );
        expect(
          await refusalOf(db, 'TRUNCATE public.grade_reviews CASCADE'),
        ).toEqual({
          message: 'ALLOWED',
          code: undefined,
          detail: undefined,
        });
      }));

    it('a disposable fixture reset under session_replication_role = replica still works (rolled back)', () =>
      inRollback(pool, async (db) => {
        await db.query("SET LOCAL session_replication_role = 'replica'");
        expect(
          await refusalOf(db, 'TRUNCATE public.audit_logs CASCADE'),
        ).toEqual({
          message: 'ALLOWED',
          code: undefined,
          detail: undefined,
        });
      }));
  },
);
