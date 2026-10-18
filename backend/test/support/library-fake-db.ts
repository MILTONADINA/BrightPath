import { releaseLocks, lockRow, FakeTxn } from './library-fake-db-locks';
import { FakeTable } from './library-fake-db-table';
import type { FakeRow } from './library-fake-db-shape';

export { FAKE_STATS } from './library-fake-db-locks';
export { FAKE_HOOKS } from './library-fake-db-table';
export { prismaModelShape } from './library-fake-db-shape';
export type { FakeRow } from './library-fake-db-shape';
export type { Args, Group } from './library-fake-db-table';

/**
 * In-memory stand-in for the BPA-LIBRARY tables, shared by the D4 joined-journey,
 * the fine-transition and the D5 acceptance suites (it used to be copied, byte
 * for byte, into each of them).
 *
 * It models what the database guarantees and the services rely on: atomic
 * single-statement updateMany (compare-and-set), the unique and partial-unique
 * indexes of the migration, and all-or-nothing transactions (an undo log per
 * transaction, so concurrent transactions that interleave at an await never undo
 * each other's writes).
 *
 * Row locks are modelled too (an UPDATE and `SELECT ... FOR UPDATE` lock the row
 * until the transaction ends, a waiter blocks, and a wait that would close a cycle
 * is a deadlock - SQLSTATE 40P01 - raised on the waiter), because the order in which
 * a unit of work takes its locks is a correctness property: a cancel and a loan that
 * take the same two rows in opposite orders deadlock on the real database, and a
 * fake with no lock waits cannot show it. `stats.deadlocks` counts them.
 *
 * It ALSO models what Prisma itself refuses, because a fake that is more
 * permissive than the client hides real failures: a `null` filter on a REQUIRED
 * scalar column is a PrismaClientValidationError (the real client answers
 * `{ organization_id: null }` on a NOT NULL column with a validation error, which
 * the global filter turns into a misleading HTTP 400), and a `create` that omits
 * a required column without a default, or sets one to null, is refused. The
 * required/optional shape of every table is READ FROM prisma/schema.prisma, so
 * the fake cannot drift from the models it stands in for.
 */
const NOW = () => new Date();
export function createFakeLibraryDb(
  seed: {
    tenants?: FakeRow[];
    organizations?: FakeRow[];
    students?: FakeRow[];
    staff?: FakeRow[];
    user_roles?: FakeRow[];
    library_fine_policy_versions?: FakeRow[];
  } = {},
) {
  const stamp = () => ({ created_at: NOW(), updated_at: NOW() });
  const T = {
    library_titles: new FakeTable('library_titles', () => ({
      id: undefined,
      language: 'en',
      version: 1,
      ...stamp(),
    })),
    library_copies: new FakeTable(
      'library_copies',
      () => ({
        id: undefined,
        condition: 'good',
        custody_state: 'AVAILABLE',
        version: 1,
        retired_at: null,
        generated: false,
        ...stamp(),
      }),
      [
        [
          'library_copies_identifier_key',
          ['tenant_id', 'organization_id', 'copy_identifier'],
        ],
      ],
    ),
    library_licences: new FakeTable('library_licences', () => ({
      id: undefined,
      version: 1,
      ...stamp(),
    })),
    library_custody_transitions: new FakeTable(
      'library_custody_transitions',
      () => ({ id: undefined, occurred_at: NOW() }),
      [
        ['library_custody_transitions_intent_key', ['tenant_id', 'intent_id']],
        [
          'library_custody_one_commit_per_version',
          ['tenant_id', 'target_kind', 'target_id', 'resulting_version'],
          (r) => r.outcome === 'COMMITTED',
        ],
      ],
    ),
    library_reservations: new FakeTable(
      'library_reservations',
      () => ({
        id: undefined,
        reservation_date: NOW(),
        status: 'active',
        book_id: null,
        student_id: null,
        staff_id: null,
        ...stamp(),
      }),
      [
        [
          'library_reservations_one_active_copy',
          ['tenant_id', 'organization_id', 'target_id'],
          (r) => r.target_kind === 'COPY' && r.status === 'active',
        ],
        ['library_reservations_tenant_intent_key', ['tenant_id', 'intent_id']],
      ],
    ),
    library_loans: new FakeTable(
      'library_loans',
      () => ({
        id: undefined,
        loaned_at: NOW(),
        returned_at: null,
        returned_by: null,
        return_intent_id: null,
        return_condition: null,
        condition_disputed: false,
        condition_note: null,
        reservation_id: null,
        ...stamp(),
      }),
      [
        [
          'library_loans_one_open_per_copy',
          ['tenant_id', 'organization_id', 'copy_id'],
          (r) => r.returned_at === null,
        ],
        ['library_loans_intent_key', ['tenant_id', 'intent_id']],
        ['library_loans_return_intent_key', ['tenant_id', 'return_intent_id']],
      ],
    ),
    library_losses: new FakeTable('library_losses', () => ({
      id: undefined,
      latest_version: 1,
      state: 'RECORDED',
      ...stamp(),
    })),
    library_loss_versions: new FakeTable(
      'library_loss_versions',
      () => ({
        id: undefined,
        reviewed_by: null,
        review_decision: null,
        supersedes_version: null,
        created_at: NOW(),
      }),
      [
        ['library_loss_versions_version_key', ['loss_id', 'version']],
        ['library_loss_versions_intent_key', ['tenant_id', 'intent_id']],
      ],
    ),
    library_fine_policy_versions: new FakeTable(
      'library_fine_policy_versions',
      () => ({ id: undefined, created_at: NOW() }),
      [['policy_key', ['tenant_id', 'organization_id', 'policy_version']]],
    ),
    library_fine_obligations: new FakeTable(
      'library_fine_obligations',
      () => ({
        id: undefined,
        state: 'ASSESSED',
        version: 1,
        assessed_at: NOW(),
        reason: null,
        loan_id: null,
        ...stamp(),
      }),
      [['library_fine_obligations_intent_key', ['tenant_id', 'intent_id']]],
    ),
    library_fine_appeals: new FakeTable(
      'library_fine_appeals',
      () => ({
        id: undefined,
        state: 'OPEN',
        late: false,
        filed_at: NOW(),
        decision: null,
        decision_reasoning: null,
        decided_by: null,
        decided_at: null,
        correction_ledger_ref: null,
        decision_intent_id: null,
        ...stamp(),
      }),
      [
        [
          'library_fine_appeals_one_open_per_fine',
          ['tenant_id', 'organization_id', 'fine_id'],
          (r) => r.state === 'OPEN',
        ],
        [
          'library_fine_appeals_filed_intent_key',
          ['tenant_id', 'filed_intent_id'],
        ],
      ],
    ),
    library_intents: new FakeTable(
      'library_intents',
      () => ({
        outcome: 'PENDING',
        result_ref: null,
        reason: null,
        ...stamp(),
      }),
      [['library_intents_pkey', ['tenant_id', 'intent_id']]],
    ),
    audit_logs: new FakeTable('audit_logs', () => ({
      id: undefined,
      created_at: NOW(),
    })),
    tenants: new FakeTable('tenants', () => ({})),
    organizations: new FakeTable('organizations', () => ({})),
    students: new FakeTable('students', () => ({ deleted_at: null })),
    staff: new FakeTable('staff', () => ({ deleted_at: null })),
    user_roles: new FakeTable('user_roles', () => ({})),
    schools: new FakeTable('schools', () => ({})),
  };
  for (const [name, rows] of Object.entries(seed))
    T[name as keyof typeof T].rows.push(...rows);

  const client = (undo: Array<() => void>, txn?: FakeTxn) => {
    const c: FakeRow = {};
    for (const name of Object.keys(T))
      c[name] = T[name as keyof typeof T].api(undo, txn);
    // Raw SQL is only used to lock one row (`SELECT id FROM public.<table> WHERE id
    // = $1 AND tenant_id = $2 [AND organization_id = $3] FOR UPDATE`): lock it for
    // the rest of the transaction and report it when it exists (a borrower must
    // also be live).
    c.$queryRaw = async (sql: {
      values?: unknown[];
      strings: readonly string[];
    }) => {
      const [id, tenant, org] = sql.values ?? [];
      const text = sql.strings.join('?');
      // The fake enforces the school-scoped intent keys (the applied schema).
      if (/pg_constraint/.test(text)) return [{ ok: 1 }];
      const table = /public\.staff/.test(text)
        ? T.staff
        : /public\.students/.test(text)
          ? T.students
          : /public\.library_reservations/.test(text)
            ? T.library_reservations
            : /public\.library_loans/.test(text)
              ? T.library_loans
              : /public\.library_losses/.test(text)
                ? T.library_losses
                : /public\.library_fine_appeals/.test(text)
                  ? T.library_fine_appeals
                  : null;
      if (!table) return [];
      const row = table.rows.find(
        (r) =>
          r.id === id &&
          r.tenant_id === tenant &&
          (org === undefined || r.organization_id === org) &&
          (!/state = 'OPEN'/.test(text) || r.state === 'OPEN') &&
          r.deleted_at == null,
      );
      if (!row) return [];
      await lockRow(txn, row);
      return [{ id }];
    };
    return c;
  };

  const prisma: FakeRow = client([]);
  prisma.$transaction = async <T>(fn: (tx: FakeRow) => Promise<T>) => {
    const undo: Array<() => void> = [];
    const txn = new FakeTxn();
    try {
      return await fn(client(undo, txn));
    } catch (error) {
      undo.reverse().forEach((revert) => revert());
      throw error;
    } finally {
      releaseLocks(txn);
    }
  };
  return { prisma, tables: T };
}
