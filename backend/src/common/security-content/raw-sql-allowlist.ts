/**
 * Feature 79 FR-003 / SC-003 - the single closed allowlist of `Prisma.raw`
 * (and other dynamic SQL fragment) call sites.
 *
 * Every non-test file that calls `Prisma.raw(` MUST appear here with the
 * reason its fragment cannot carry caller-controlled text. The allowlist spec
 * (fr-003-raw-sql-allowlist.spec.ts) fails when a file calls `Prisma.raw` and
 * is not listed, when a listed file no longer calls it (stale entry), and when
 * `$queryRawUnsafe` / `$executeRawUnsafe` appears in any non-test file.
 *
 * Adding an entry is a security review act: the reviewer confirms that every
 * `Prisma.raw` argument is a compile-time constant or passes through
 * `safe-sql-identifier.helper.ts` (closed identifier allowlist), and that all
 * values are bound with tagged-template parameters.
 */
export interface RawSqlAllowlistEntry {
  /** Path relative to backend/src. */
  file: string;
  /** What the fragment is and why no caller text reaches it. */
  reason: string;
}

export const RAW_SQL_ALLOWLIST: readonly RawSqlAllowlistEntry[] = Object.freeze(
  [
    {
      file: 'analytics/analytics-access-scope.helper.ts',
      reason:
        'organization column identifier passes assertSafeIdentifier with a closed allowlist; values bound as tagged-template parameters',
    },
    {
      file: 'academic/academic-parent-lock.ts',
      reason:
        'parent table identifier passes assertSafeIdentifier with a closed allowlist; values bound as tagged-template parameters',
    },
    {
      file: 'academic/subject-delete-guard.helper.ts',
      reason:
        'dependent table identifier passes assertSafeIdentifier with a closed allowlist; values bound as tagged-template parameters',
    },
    {
      file: 'academic/live-cascade-children.helper.ts',
      reason:
        'child table, fk column and parent table each identifier passes assertSafeIdentifier with a closed allowlist; values bound as tagged-template parameters',
    },
    {
      file: 'audit/audit-read-scope.helper.ts',
      reason:
        'optional audit_logs alias passes assertSafeIdentifier with a closed allowlist (a, al, audit_logs); fact_class bound as a tagged-template parameter',
    },
    {
      file: 'auth/mfa-session-proof.helper.ts',
      reason:
        'SEC-005 assurance query uses only compile-time constant column references a.uid and a.sid in the lateral elevation query; subjectId and sessionId are bound as tagged-template parameters',
    },
    {
      file: 'lms/lms-discussion-thread-view.helper.ts',
      reason:
        'keyset alias (f or p) passes assertSafeIdentifier with a closed allowlist; cursor timestamp and id bound as tagged-template parameters',
    },
    {
      file: 'assets/assets-stores-scope.helper.ts',
      reason:
        'store organization column identifier passes assertSafeIdentifier with a closed allowlist; values bound as tagged-template parameters',
    },
    {
      file: 'backup/backup-restore-guard.helper.ts',
      reason:
        'qualified restore count table identifier passes assertSafeIdentifier with a closed allowlist; values bound as tagged-template parameters',
    },
    {
      file: 'backup/backup-restore-lock.helper.ts',
      reason:
        'qualified restore lock table identifier passes assertSafeIdentifier with a closed allowlist; values bound as tagged-template parameters',
    },
    {
      file: 'boarding/boarding-live-student.sql.ts',
      reason:
        'student and allocation aliases each identifier passes assertSafeIdentifier with a closed allowlist; values bound as tagged-template parameters',
    },
    {
      file: 'cache/postgres-throttler.queries.ts',
      reason:
        'throttler table identifier passes assertSafeIdentifier with a closed allowlist; values bound as tagged-template parameters',
    },
    {
      file: 'common/jsonb-merge.util.ts',
      reason:
        'table and column identifier passes assertSafeIdentifier with a closed allowlist; values bound as tagged-template parameters',
    },
    {
      file: 'common/locked-parent-delete.helper.ts',
      reason:
        'locked parent table identifier passes assertSafeIdentifier with a closed allowlist; values bound as tagged-template parameters',
    },
    {
      file: 'finance/finance-analytics-scope.helper.ts',
      reason:
        'currency alias identifier passes assertSafeIdentifier with a closed allowlist; values bound as tagged-template parameters',
    },
    {
      file: 'finance/finance-jsonb-sql.helper.ts',
      reason:
        'compile-time constant regular-expression literals (UUID and money shapes); no caller text',
    },
    {
      file: 'finance/payments-export-generation.helper.ts',
      reason:
        'alias and date column each identifier passes assertSafeIdentifier with a closed allowlist; values bound as tagged-template parameters',
    },
    {
      file: 'misc/misc-event-subresource-authz.helper.ts',
      reason:
        'row lock mode identifier passes assertSafeIdentifier with a closed allowlist; values bound as tagged-template parameters',
    },
    {
      file: 'sync/sync-pull.util.ts',
      reason:
        'compile-time constant column lists; tenant_id, since and cursor bound as parameters',
    },
  ],
);

/** Matches the forbidden unsafe raw APIs in source text. */
export const UNSAFE_RAW_API = /\$(queryRawUnsafe|executeRawUnsafe)\s*[(<]/;
/** Matches a dynamic fragment call. */
export const PRISMA_RAW_CALL = /\bPrisma\.raw\s*\(/;
