import { Logger } from '@nestjs/common';
import { buildAuditSearchWhere } from '../audit/audit-search.service';
import { ErrorCode } from '../common/errors/error-codes';
import {
  PUBLISHED_WORKFLOW_CONTRACT,
  WORKFLOW_TRANSITION_IDS,
} from '../common/workflow-contract/workflow-contract.registry';
import { resolveAttendanceScope } from './attendance-organization-scope.helper';
import { resolveGrantedAttendanceCohort } from './attendance-grant-cohort.helper';
import {
  authoritativeAuditHarness,
  CORRECTION,
  REASON,
  SCHOOL,
  type Mutation,
} from './attendance-authoritative-audit.spec-helper';
import {
  ACTOR,
  COMMIT,
  ORG,
  POLICY,
  TENANT,
} from './attendance-commit-fixture.spec-helper';

jest.mock('./attendance-organization-scope.helper', () => ({
  ...jest.requireActual('./attendance-organization-scope.helper'),
  resolveAttendanceScope: jest.fn(),
}));
jest.mock('./attendance-grant-cohort.helper', () => ({
  ...jest.requireActual('./attendance-grant-cohort.helper'),
  resolveGrantedAttendanceCohort: jest.fn(),
}));

// Publication is a workflow transition: its searchable names are the ones its
// contract entry registers (audit_event / aggregate_id), which is what the
// BP-AUDIT-SEARCH-001 journey looks for. They are spelled out here on purpose,
// so a change on either side (writer or contract) fails this file.
const CASES: [Mutation, string, string, string][] = [
  [
    'publication',
    'workflow.transition.committed',
    'attendance_policy_version',
    POLICY,
  ],
  ['commit', 'CREATE', 'AttendanceCommit', COMMIT],
  ['correction', 'CREATE', 'AttendanceCorrection', CORRECTION],
];
const FACTS: Record<Mutation, [string, string]> = {
  publication: ['attendance.policy.publish', 'attendance_policy_versions'],
  commit: ['attendance.session.commit', 'attendance_commits'],
  correction: ['attendance.mark.correct', 'attendance_corrections'],
};

describe('INV-TRUTH-036 CTO-ATTENDANCE-AUDIT-001 authoritative attendance audit', () => {
  beforeEach(() => {
    jest
      .mocked(resolveAttendanceScope)
      .mockResolvedValue({ tenantId: TENANT, organizationId: ORG });
    jest.mocked(resolveGrantedAttendanceCohort).mockResolvedValue(ORG);
    jest.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
  });
  afterEach(() => jest.restoreAllMocks());

  describe.each(CASES)('%s', (mutation, action, resourceType, resourceId) => {
    let h: Awaited<ReturnType<typeof authoritativeAuditHarness>>;
    beforeEach(async () => {
      h = await authoritativeAuditHarness(mutation);
    });
    afterEach(async () => {
      await h.close();
    });

    it('commits exactly one searchable actor/action/resource/tenant/school fact without free text or marks', async () => {
      await h.run();
      const where = buildAuditSearchWhere(
        { tenantId: TENANT, operator: false, schoolIds: [SCHOOL] },
        {
          actor_id: ACTOR,
          action,
          entity_type: resourceType,
          entity_id: resourceId,
        },
      );
      const facts = h
        .state()
        .audits.filter((row) =>
          Object.entries(where).every(
            ([key, value]) => Reflect.get(row, key) === value,
          ),
        );
      expect(facts).toEqual([
        {
          tenant_id: TENANT,
          school_id: SCHOOL,
          user_id: ACTOR,
          action,
          resource_type: resourceType,
          resource_id: resourceId,
          changes: {},
          status: 'success',
          ip_address: undefined,
          user_agent: undefined,
        },
      ]);
      if (mutation === 'publication') {
        expect(h.state().policy.status).toBe('published');
        expect(h.state().transitions).toHaveLength(1);
      } else if (mutation === 'commit') {
        expect(h.state().commit?.id).toBe(COMMIT);
      } else {
        expect(h.state().correction?.id).toBe(CORRECTION);
      }
      expect(h.prisma.audit_logs.create).not.toHaveBeenCalled();
      expect(h.prisma.schools.findFirst).not.toHaveBeenCalled();
      await h.run();
      expect(h.state().audits).toEqual(facts);
      expect(h.prisma.$transaction).toHaveBeenCalledTimes(1);
    });

    // Feature 15 FR-002/FR-003: the chained fact is written in the same
    // business transaction as the legacy row, and carries ids only.
    it('appends exactly one chained MUTATION fact in the business transaction, with ids only', async () => {
      await h.run();
      const [operation, table] = FACTS[mutation];
      const facts = h.state().facts;
      expect(facts).toHaveLength(1);
      expect(facts[0]).toMatchObject({
        tenant_id: TENANT,
        organization_id: ORG,
        fact_class: 'MUTATION',
        catalogue_operation_id: operation,
        principal_type: 'USER',
        principal_id: ACTOR,
        decision: 'ALLOWED',
        target_ref: `${table}:${resourceId}`,
      });
      const text = JSON.stringify(facts[0], (_key, value: unknown) =>
        typeof value === 'bigint' ? value.toString() : value,
      );
      expect(text).not.toContain(REASON);
      expect(text).not.toContain('ABSENT');
    });

    it('rolls back the business mutation and legacy row when the chained fact fails', async () => {
      const before = structuredClone(h.state());
      h.failure.fact = true;
      await expect(h.run()).rejects.toMatchObject({
        code: ErrorCode.AUDIT_WRITE_FAILED,
      });
      expect(h.state()).toEqual(before);
      expect(h.state().facts).toEqual([]);
      expect(h.state().audits).toEqual([]);
    });

    it('rolls back the business mutation when the audit insert fails', async () => {
      const before = structuredClone(h.state());
      h.failure.audit = true;
      await expect(h.run()).rejects.toThrow('injected audit write failure');
      expect(h.state()).toEqual(before);
      expect(h.state().audits).toEqual([]);
    });

    it('refuses and rolls back when the tenant and leaf have no searchable school', async () => {
      const before = structuredClone(h.state());
      h.failure.school = true;
      await expect(h.run()).rejects.toMatchObject({
        code: ErrorCode.AUDIT_FACT_UNAVAILABLE,
      });
      expect(h.state()).toEqual(before);
      expect(h.state().audits).toEqual([]);
    });

    it('leaves NO audit row or mutation when commit fails after the audit write', async () => {
      const before = structuredClone(h.state());
      h.failure.commit = true;
      await expect(h.run()).rejects.toThrow(
        'injected transaction commit failure',
      );
      expect(h.state()).toEqual(before);
      expect(h.state().audits).toEqual([]);
    });
  });

  it('names the publication fact from its workflow contract entry, never with a generic verb or a second resource spelling (BP-AUDIT-SEARCH-001)', async () => {
    const entry = PUBLISHED_WORKFLOW_CONTRACT.transitions.find(
      (candidate) =>
        candidate.transition_id ===
        WORKFLOW_TRANSITION_IDS.ATTENDANCE_POLICY_PUBLISH,
    );
    // The registered vocabulary the audit search journey requires.
    expect(entry).toMatchObject({
      audit_event: 'workflow.transition.committed',
      aggregate_id: 'attendance_policy_version',
    });
    const h = await authoritativeAuditHarness('publication');
    try {
      await h.run();
      const names = h
        .state()
        .audits.map((row) => [row.action, row.resource_type, row.resource_id]);
      expect(names).toEqual([
        ['workflow.transition.committed', 'attendance_policy_version', POLICY],
      ]);
      // The fact and the TransitionRecord name the same aggregate type.
      expect(h.state().transitions).toEqual([
        expect.objectContaining({
          aggregate_type: 'attendance_policy_version',
          aggregate_id: POLICY,
        }),
      ]);
      // The generic names the writer used before this fix are gone: the real
      // search predicate for them matches no row of this publication.
      for (const stale of [
        { action: 'UPDATE' },
        { entity_type: 'AttendancePolicyVersion' },
      ]) {
        const where = buildAuditSearchWhere(
          { tenantId: TENANT, operator: false, schoolIds: [SCHOOL] },
          { entity_id: POLICY, ...stale },
        );
        expect(
          h
            .state()
            .audits.filter((row) =>
              Object.entries(where).every(
                ([key, value]) => Reflect.get(row, key) === value,
              ),
            ),
        ).toEqual([]);
      }
    } finally {
      await h.close();
    }
  });

  it('creates a policy draft without an audit fact', async () => {
    const h = await authoritativeAuditHarness('publication');
    try {
      h.prisma.attendance_policy_versions.findFirst.mockResolvedValueOnce(null);
      await h.draft();
      expect(h.prisma.attendance_policy_versions.create).toHaveBeenCalledTimes(
        1,
      );
      expect(h.state().audits).toEqual([]);
      expect(h.prisma.audit_logs.create).not.toHaveBeenCalled();
    } finally {
      await h.close();
    }
  });
});
