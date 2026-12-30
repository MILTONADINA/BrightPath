import { ErrorCode } from '../common/errors/error-codes';
import {
  MigrationProposal,
  migrationScopeSafe,
} from './tertiary-attendance-migration-scope.helper';

const scoped = ['tenant_id', 'organization_id', 'id'];
const good: MigrationProposal = {
  tables: [
    { name: 'course_sessions', columns: scoped, aggregate: 'course_session' },
  ],
  foreignKeys: [
    {
      fromTable: 'course_attendance',
      toTable: 'course_sessions',
      columns: scoped,
    },
  ],
  existingAggregates: ['school_attendance'],
  reviewedAggregates: [],
  reconciliationDecisionAccepted: true,
};

describe('FR-003 aggregate reconciliation gate', () => {
  it('accepts a scoped, reconciled, non-duplicate proposal', () => {
    expect(migrationScopeSafe(good)).toEqual({
      safe: true,
      code: null,
      violations: [],
    });
  });

  it('rejects a cross-tenant foreign key', () => {
    const v = migrationScopeSafe({
      ...good,
      foreignKeys: [
        { fromTable: 'a', toTable: 'b', columns: ['organization_id', 'id'] },
      ],
    });
    expect(v.safe).toBe(false);
    expect(v.code).toBe(ErrorCode.TERTIARY_ATTENDANCE_MIGRATION_REJECTED);
    expect(v.violations).toContain('fk.a->b.not_tenant_id_scoped');
  });

  it('rejects a foreign key missing the leaf school', () => {
    const v = migrationScopeSafe({
      ...good,
      foreignKeys: [
        { fromTable: 'a', toTable: 'b', columns: ['tenant_id', 'id'] },
      ],
    });
    expect(v.violations).toContain('fk.a->b.not_organization_id_scoped');
  });

  it('rejects an unreviewed duplicate of an existing aggregate, accepts it once reviewed', () => {
    const dup = {
      ...good,
      tables: [
        {
          name: 'course_attendance_x',
          columns: scoped,
          aggregate: 'school_attendance',
        },
      ],
    };
    expect(migrationScopeSafe(dup).violations).toContain(
      'aggregate.school_attendance.unreviewed_duplicate',
    );
    expect(
      migrationScopeSafe({ ...dup, reviewedAggregates: ['school_attendance'] })
        .safe,
    ).toBe(true);
  });

  it('rejects two new tables claiming one aggregate', () => {
    const t = { columns: scoped, aggregate: 'course_attendance' };
    const v = migrationScopeSafe({
      ...good,
      tables: [
        { name: 'a', ...t },
        { name: 'b', ...t },
      ],
    });
    expect(v.violations).toContain(
      'aggregate.course_attendance.unreviewed_duplicate',
    );
  });

  it('rejects when the reconciliation decision is not accepted or a table lacks scope columns', () => {
    const v = migrationScopeSafe({
      ...good,
      reconciliationDecisionAccepted: false,
      tables: [{ name: 't', columns: ['id'], aggregate: 'x' }],
    });
    expect(v.violations).toEqual(
      expect.arrayContaining([
        'reconciliation.decision_missing',
        'table.t.missing_tenant_id',
        'table.t.missing_organization_id',
      ]),
    );
    expect(migrationScopeSafe(null).safe).toBe(false);
  });
});
