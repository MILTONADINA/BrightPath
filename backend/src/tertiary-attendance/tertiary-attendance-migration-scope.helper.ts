import { ErrorCode } from '../common/errors/error-codes';

/**
 * FR-003 / US-85.3: a course-attendance migration proposal is rejected before schema
 * execution when it lacks the accepted reconciliation decision, carries a foreign key
 * that does not preserve tenant AND leaf-school scope, or adds an unreviewed duplicate
 * aggregate beside the existing school attendance records.
 */
export interface MigrationForeignKey {
  fromTable: string;
  toTable: string;
  columns: readonly string[];
}

export interface MigrationTable {
  name: string;
  columns: readonly string[];
  /** Domain aggregate the table represents, e.g. "course_attendance". */
  aggregate: string;
}

export interface MigrationProposal {
  tables: readonly MigrationTable[];
  foreignKeys: readonly MigrationForeignKey[];
  /** Aggregates already present (e.g. school attendance_records). */
  existingAggregates: readonly string[];
  /** Aggregates whose duplication was reviewed and accepted. */
  reviewedAggregates: readonly string[];
  reconciliationDecisionAccepted: boolean;
}

export interface MigrationScopeVerdict {
  safe: boolean;
  code: ErrorCode | null;
  violations: string[];
}

const SCOPE_COLUMNS = ['tenant_id', 'organization_id'] as const;

export function migrationScopeSafe(
  proposal: MigrationProposal | null | undefined,
): MigrationScopeVerdict {
  const violations: string[] = [];
  if (!proposal) violations.push('proposal.missing');
  else {
    if (proposal.reconciliationDecisionAccepted !== true) {
      violations.push('reconciliation.decision_missing');
    }
    for (const t of proposal.tables) {
      for (const c of SCOPE_COLUMNS) {
        if (!t.columns.includes(c))
          violations.push(`table.${t.name}.missing_${c}`);
      }
    }
    for (const fk of proposal.foreignKeys) {
      for (const c of SCOPE_COLUMNS) {
        if (!fk.columns.includes(c)) {
          violations.push(`fk.${fk.fromTable}->${fk.toTable}.not_${c}_scoped`);
        }
      }
    }
    const seen = new Map<string, string>();
    for (const t of proposal.tables) {
      const duplicate =
        proposal.existingAggregates.includes(t.aggregate) ||
        seen.has(t.aggregate);
      if (duplicate && !proposal.reviewedAggregates.includes(t.aggregate)) {
        violations.push(`aggregate.${t.aggregate}.unreviewed_duplicate`);
      }
      seen.set(t.aggregate, t.name);
    }
  }
  return {
    safe: violations.length === 0,
    code:
      violations.length === 0
        ? null
        : ErrorCode.TERTIARY_ATTENDANCE_MIGRATION_REJECTED,
    violations,
  };
}
