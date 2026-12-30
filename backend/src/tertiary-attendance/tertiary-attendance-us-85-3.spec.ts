import { migrationScopeSafe } from './tertiary-attendance-migration-scope.helper';

describe('US-85.3 migration-proposal review gate', () => {
  it('a proposal with a cross-tenant key is rejected before execution with a named violation', () => {
    const v = migrationScopeSafe({
      tables: [],
      foreignKeys: [
        {
          fromTable: 'course_attendance',
          toTable: 'attendance_records',
          columns: ['id'],
        },
      ],
      existingAggregates: [],
      reviewedAggregates: [],
      reconciliationDecisionAccepted: true,
    });
    expect(v.safe).toBe(false);
    expect(v.violations).toHaveLength(2);
  });

  it('an empty proposal without an accepted decision is rejected', () => {
    const v = migrationScopeSafe({
      tables: [],
      foreignKeys: [],
      existingAggregates: [],
      reviewedAggregates: [],
      reconciliationDecisionAccepted: false,
    });
    expect(v.violations).toEqual(['reconciliation.decision_missing']);
  });
});
