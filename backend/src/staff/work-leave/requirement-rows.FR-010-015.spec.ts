import { Prisma } from '@prisma/client';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import {
  approveTimesheet,
  correctTimesheet,
  prepareTimesheet,
} from './work-leave-timesheet.helper';
import {
  createLeaveRequest,
  listLeaveRequests,
  readLeaveEvidence,
} from './work-leave-leave-request.helper';
import { decideLeave } from './work-leave-leave-decision.helper';
import {
  recordEmergencyLeave,
  reconcileEmergencyLeave,
} from './work-leave-leave-emergency.helper';
import { publishLeavePolicy } from './work-leave-leave-policy.helper';
import {
  readAssessment,
  recordAssessment,
} from './work-leave-assessment.helper';
import { admitPayrollTimeInput } from './work-leave-payroll-input.helper';
import { requestDigest } from './work-leave-access.helper';
import { WorkLeavePayrollTimeInputDto } from './dto/work-leave-timesheet.dto';
import {
  actor,
  auditedTypes,
  fakeDeps,
  ORG,
  STAFF_ID,
  SUBJECT_USER,
  TENANT,
  uuid,
  writtenModels,
} from './work-leave-fixture.spec-helper';

const D = (v: string | number) => new Prisma.Decimal(v);

function sheetDeps(conflicted: boolean | null = false) {
  const f = fakeDeps({
    ports: { conflicts: { isConflicted: async () => conflicted } },
  });
  f.prisma.timesheets.findFirst.mockImplementation(
    async (a: { where: { intent_id?: string } }) =>
      a.where.intent_id
        ? null
        : {
            id: uuid(10),
            tenant_id: TENANT,
            organization_id: ORG,
            staff_id: STAFF_ID,
            current_version: 1,
          },
  );
  f.prisma.timesheet_versions.findFirst.mockImplementation(
    async (a: { where: { intent_id?: string } }) =>
      a.where.intent_id ? null : { id: uuid(11), version: 1 },
  );
  f.prisma.timesheet_entries.findMany.mockResolvedValue([
    {
      id: uuid(21),
      work_date: new Date('2026-03-02'),
      minutes: 480,
      entry_state: 'OBSERVED',
      observation_ids: [uuid(31)],
      leave_request_id: null,
    },
    {
      id: uuid(22),
      work_date: new Date('2026-03-03'),
      minutes: 0,
      entry_state: 'DISPUTED',
      observation_ids: [uuid(32)],
      leave_request_id: null,
    },
    {
      id: uuid(23),
      work_date: new Date('2026-03-04'),
      minutes: 0,
      entry_state: 'LEAVE_OVERLAP',
      observation_ids: [uuid(33)],
      leave_request_id: uuid(40),
    },
    {
      id: uuid(24),
      work_date: new Date('2026-03-05'),
      minutes: 0,
      entry_state: 'UNRESOLVED',
      observation_ids: [uuid(34)],
      leave_request_id: null,
    },
  ]);
  return f;
}
const approve = (over: Record<string, unknown> = {}) => ({
  intent_id: uuid(2),
  expected_version: 1,
  reviewed_entry_ids: [uuid(22), uuid(23), uuid(24)],
  ...over,
});

const request = (over: Record<string, unknown> = {}) => ({
  id: uuid(9),
  tenant_id: TENANT,
  organization_id: ORG,
  staff_id: STAFF_ID,
  requester_user_id: SUBJECT_USER,
  policy_version_id: uuid(50),
  leave_type_code: 'BEREAVEMENT',
  category: 'BEREAVEMENT',
  start_date: new Date('2026-04-06'),
  end_date: new Date('2026-04-06'),
  days: D(1),
  reason: 'private family detail',
  state: 'REQUESTED',
  version: 1,
  created_at: new Date(),
  ...over,
});
const policy = {
  id: uuid(50),
  leave_types: [
    {
      code: 'BEREAVEMENT',
      category: 'BEREAVEMENT',
      accrual_days: '3',
      half_days_allowed: false,
      notice_days: 0,
      evidence_category: 'BEREAVEMENT',
    },
    {
      code: 'ANNUAL',
      category: 'ANNUAL',
      accrual_days: '21',
      half_days_allowed: true,
      notice_days: 7,
    },
  ],
};

function decider(balance: string) {
  const f = fakeDeps({
    ports: { conflicts: { isConflicted: async () => false } },
  });
  f.prisma.leave_requests.findFirst.mockResolvedValue(request());
  f.prisma.leave_balance_ledger.aggregate.mockResolvedValue({
    _sum: { days: D(balance) },
  });
  return f;
}
const decision = (over: Record<string, unknown> = {}) => ({
  intent_id: uuid(2),
  expected_version: 1,
  outcome: 'APPROVED' as const,
  reason: 'Approved',
  ...over,
});

describe('feature 43 requirement rows FR-010..FR-015', () => {
  it('BP-EMPLOYMENT-TIMESHEET-APPROVE-001 FR-010: perfect clock events and schedule totals still land PREPARED and never create an approved version', async () => {
    const f = fakeDeps();
    f.prisma.time_observations.findMany.mockResolvedValue([
      {
        id: uuid(1),
        work_date: new Date('2026-03-02'),
        direction: 'IN',
        observed_at: new Date('2026-03-02T07:00:00Z'),
        state: 'ACCEPTED',
        corrects_id: null,
      },
      {
        id: uuid(2),
        work_date: new Date('2026-03-02'),
        direction: 'OUT',
        observed_at: new Date('2026-03-02T15:00:00Z'),
        state: 'ACCEPTED',
        corrects_id: null,
      },
    ]);
    const out = await prepareTimesheet(f.deps, actor, {
      intent_id: uuid(1),
      staff_id: STAFF_ID,
      period_start: '2026-03-01',
      period_end: '2026-03-31',
    });
    expect(out.entries[0]).toMatchObject({
      minutes: 480,
      entry_state: 'OBSERVED',
    });
    expect(out.state).toBe('PREPARED');
    expect(
      f.prisma.timesheet_versions.create.mock.calls.map((c) => c[0].data.state),
    ).toEqual(['PREPARED']);
    expect(f.prisma.payroll_time_inputs.create).not.toHaveBeenCalled();
    expect(auditedTypes(f.audit)).toEqual(['timesheet.prepared']);
  });

  it('BP-EMPLOYMENT-TIMESHEET-APPROVE-001 FR-010: disputed, leave-overlap and unresolved entries need explicit review, stale versions and self-approval are refused, approval appends a version and keeps the observations', async () => {
    const partial = sheetDeps();
    await expect(
      approveTimesheet(
        partial.deps,
        actor,
        uuid(10),
        approve({ reviewed_entry_ids: [uuid(22), uuid(23)] }),
      ),
    ).rejects.toMatchObject({ code: 'WORK_LEAVE.REVIEW.REQUIRED' });
    expect(partial.prisma.timesheet_versions.create).not.toHaveBeenCalled();
    const stale = sheetDeps();
    await expect(
      approveTimesheet(
        stale.deps,
        actor,
        uuid(10),
        approve({ expected_version: 2 }),
      ),
    ).rejects.toMatchObject({ code: 'WORK_LEAVE.VERSION.STALE' });
    const self = sheetDeps();
    await expect(
      approveTimesheet(
        self.deps,
        { ...actor, actorUserId: SUBJECT_USER },
        uuid(10),
        approve(),
      ),
    ).rejects.toMatchObject({ code: 'WORK_LEAVE.SEPARATION_OF_DUTIES' });
    const ok = sheetDeps();
    const out = await approveTimesheet(ok.deps, actor, uuid(10), approve());
    expect(out).toMatchObject({
      version: 2,
      state: 'APPROVED',
      corrects_version_id: uuid(11),
    });
    expect(
      ok.prisma.timesheet_versions.create.mock.calls[0][0].data,
    ).toMatchObject({
      decided_by: actor.actorUserId,
      version: 2,
      reviewed_entry_ids: [uuid(22), uuid(23), uuid(24)],
    });
    expect(
      ok.prisma.timesheet_entries.createMany.mock.calls[0][0].data.flatMap(
        (e: { observation_ids: string[] }) => e.observation_ids,
      ),
    ).toEqual([uuid(31), uuid(32), uuid(33), uuid(34)]);
    expect(ok.prisma.timesheet_versions.updateMany).not.toHaveBeenCalled();
  });

  it('BP-EMPLOYMENT-TIMESHEET-APPROVE-001 FR-010: a correction by the human approver is a new CORRECTED version that cites the prior version and only owned observations', async () => {
    const f = sheetDeps();
    f.prisma.time_observations.count.mockResolvedValue(1);
    const out = await correctTimesheet(f.deps, actor, uuid(10), {
      intent_id: uuid(3),
      expected_version: 1,
      reason: 'Badge log shows 07:50',
      entries: [
        { work_date: '2026-03-03', minutes: 450, observation_ids: [uuid(32)] },
      ],
    });
    expect(out).toMatchObject({ version: 2, corrects_version_id: uuid(11) });
    expect(
      f.prisma.timesheet_entries.createMany.mock.calls[0][0].data[0],
    ).toMatchObject({
      entry_state: 'CORRECTED',
      minutes: 450,
      observation_ids: [uuid(32)],
    });
    expect(
      f.prisma.time_observations.count.mock.calls[0][0].where,
    ).toMatchObject({
      tenant_id: TENANT,
      organization_id: ORG,
      staff_id: STAFF_ID,
    });
    const foreign = sheetDeps();
    foreign.prisma.time_observations.count.mockResolvedValue(0);
    await expect(
      correctTimesheet(foreign.deps, actor, uuid(10), {
        intent_id: uuid(4),
        expected_version: 1,
        reason: 'x',
        entries: [
          { work_date: '2026-03-03', minutes: 1, observation_ids: [uuid(77)] },
        ],
      }),
    ).rejects.toMatchObject({ code: 'WORK_LEAVE.NOT_FOUND' });
    expect(auditedTypes(f.audit)).toContain('timesheet.corrected');
  });

  it('BP-EMPLOYMENT-LEAVE-001 FR-011: leave types and accrual come only from the signed policy version, with no universal default', async () => {
    const none = fakeDeps();
    await expect(
      createLeaveRequest(none.deps, actor, {
        intent_id: uuid(1),
        leave_type_code: 'SICK',
        start_date: '2026-04-06',
        end_date: '2026-04-06',
      }),
    ).rejects.toMatchObject({ code: 'WORK_LEAVE.POLICY.NOT_CONFIGURED' });
    const f = fakeDeps();
    f.prisma.leave_policy_versions.findFirst.mockResolvedValue(policy);
    await expect(
      createLeaveRequest(f.deps, actor, {
        intent_id: uuid(2),
        leave_type_code: 'SICK',
        start_date: '2026-04-06',
        end_date: '2026-04-06',
      }),
    ).rejects.toMatchObject({ code: 'WORK_LEAVE.POLICY.NOT_CONFIGURED' });
    await expect(
      createLeaveRequest(f.deps, actor, {
        intent_id: uuid(3),
        leave_type_code: 'ANNUAL',
        start_date: '2026-04-06',
        end_date: '2026-04-06',
        evidence: { category: 'MEDICAL', evidence_ref: 'EV-1' },
      }),
    ).rejects.toMatchObject({ code: 'WORK_LEAVE.DECISION.INVALID' });
    expect(writtenModels(f.prisma)).toEqual([]);
    const pub = fakeDeps();
    await publishLeavePolicy(pub.deps, actor, {
      intent_id: uuid(4),
      organization_id: ORG,
      effective_from: '2026-01-01',
      source_ref: 'SIGNED-2026',
      leave_types: [
        {
          code: 'ANNUAL',
          category: 'ANNUAL',
          accrual_days: '18',
          half_days_allowed: false,
          notice_days: 14,
        },
      ],
    });
    expect(
      pub.prisma.leave_policy_versions.create.mock.calls[0][0].data,
    ).toMatchObject({
      version: 1,
      organization_id: ORG,
      source_ref: 'SIGNED-2026',
    });
  });

  it('BP-EMPLOYMENT-LEAVE-001 FR-011: an exception decision needs a distinct unconflicted decider, an unverified conflict check fails closed and the reason is retained', async () => {
    const own = decider('3');
    own.prisma.leave_requests.findFirst.mockResolvedValue(
      request({ requester_user_id: actor.actorUserId }),
    );
    await expect(
      decideLeave(own.deps, actor, uuid(9), decision()),
    ).rejects.toMatchObject({ code: 'WORK_LEAVE.SEPARATION_OF_DUTIES' });
    const unknown = fakeDeps();
    unknown.prisma.leave_requests.findFirst.mockResolvedValue(request());
    unknown.prisma.leave_balance_ledger.aggregate.mockResolvedValue({
      _sum: { days: D(3) },
    });
    await expect(
      decideLeave(unknown.deps, actor, uuid(9), decision()),
    ).rejects.toMatchObject({ code: 'WORK_LEAVE.CONFLICT_OF_INTEREST' });
    expect(unknown.prisma.leave_decisions.create).not.toHaveBeenCalled();
    const ok = decider('3');
    await decideLeave(
      ok.deps,
      actor,
      uuid(9),
      decision({ reason: 'Compassionate exception' }),
    );
    expect(
      ok.prisma.leave_decisions.create.mock.calls[0][0].data,
    ).toMatchObject({
      reason: 'Compassionate exception',
      decided_by: actor.actorUserId,
      organization_id: ORG,
      request_version: 1,
    });
    expect(auditedTypes(ok.audit)).toContain('leave.decided');
  });

  it('BP-EMPLOYMENT-LEAVE-001 FR-012: two racing requests for one remaining day reconcile to one approval and an exact zero balance', async () => {
    const winner = decider('1');
    await decideLeave(winner.deps, actor, uuid(9), decision());
    expect(
      winner.prisma.leave_balance_ledger.create.mock.calls[0][0].data.days.toFixed(
        2,
      ),
    ).toBe('-1.00');
    // The loser reads the post-commit balance (0) and the post-commit version.
    const loserBalance = decider('0');
    await expect(
      decideLeave(
        loserBalance.deps,
        actor,
        uuid(8),
        decision({ intent_id: uuid(3) }),
      ),
    ).rejects.toMatchObject({ code: 'WORK_LEAVE.BALANCE.INSUFFICIENT' });
    const loserVersion = decider('1');
    loserVersion.prisma.leave_requests.updateMany.mockResolvedValue({
      count: 0,
    });
    await expect(
      decideLeave(
        loserVersion.deps,
        actor,
        uuid(9),
        decision({ intent_id: uuid(4) }),
      ),
    ).rejects.toMatchObject({ code: 'WORK_LEAVE.VERSION.STALE' });
    for (const l of [loserBalance, loserVersion]) {
      expect(l.prisma.leave_balance_ledger.create).not.toHaveBeenCalled();
      expect(l.prisma.leave_decisions.create).not.toHaveBeenCalled();
    }
    // A partial approval at the payroll cutoff debits only the approved portion, never more than the request.
    const partial = decider('5');
    partial.prisma.leave_requests.findFirst.mockResolvedValue(
      request({ days: D(3) }),
    );
    await decideLeave(
      partial.deps,
      actor,
      uuid(9),
      decision({ outcome: 'PARTLY_APPROVED', approved_days: '2.5' }),
    );
    expect(
      partial.prisma.leave_balance_ledger.create.mock.calls[0][0].data.days.toFixed(
        2,
      ),
    ).toBe('-2.50');
    const over = decider('5');
    over.prisma.leave_requests.findFirst.mockResolvedValue(
      request({ days: D(3) }),
    );
    await expect(
      decideLeave(
        over.deps,
        actor,
        uuid(9),
        decision({ outcome: 'PARTLY_APPROVED', approved_days: '3' }),
      ),
    ).rejects.toMatchObject({ code: 'WORK_LEAVE.DECISION.INVALID' });
  });

  it('BP-EMPLOYMENT-LEAVE-001 FR-012: bereavement evidence is stored apart, hidden from managers and payroll views and read only through an audited decider operation', async () => {
    const f = fakeDeps();
    f.prisma.leave_policy_versions.findFirst.mockResolvedValue(policy);
    f.prisma.staff.findFirst.mockResolvedValue({
      id: STAFF_ID,
      organization_id: ORG,
      user_id: actor.actorUserId,
    });
    await createLeaveRequest(f.deps, actor, {
      intent_id: uuid(1),
      leave_type_code: 'BEREAVEMENT',
      start_date: '2026-04-06',
      end_date: '2026-04-06',
      evidence: { category: 'BEREAVEMENT', evidence_ref: 'EV-BR-1' },
    });
    expect(
      JSON.stringify(f.prisma.leave_requests.create.mock.calls[0][0].data),
    ).not.toContain('EV-BR-1');
    expect(f.prisma.leave_evidence.create.mock.calls[0][0].data).toMatchObject({
      category: 'BEREAVEMENT',
      evidence_ref: 'EV-BR-1',
      organization_id: ORG,
    });
    f.prisma.leave_requests.findMany.mockResolvedValue([request()]);
    const view = await listLeaveRequests(f.deps, actor, { scope: 'managed' });
    expect(JSON.stringify(view)).not.toMatch(/EV-BR-1|private family detail/);
    expect(view.items[0]).not.toHaveProperty('reason');
    expect(f.prisma.leave_evidence.findMany).not.toHaveBeenCalled();
    f.prisma.leave_requests.findFirst.mockResolvedValue({
      id: uuid(9),
      organization_id: ORG,
      requester_user_id: SUBJECT_USER,
    });
    await readLeaveEvidence(f.deps, actor, uuid(9));
    expect(f.audit.logAwait.mock.calls.at(-1)).toEqual([
      expect.objectContaining({
        resourceType: 'leave.evidence.read',
        action: 'READ',
      }),
      { failClosed: true },
    ]);
    f.prisma.leave_requests.findFirst.mockResolvedValue({
      id: uuid(9),
      organization_id: ORG,
      requester_user_id: actor.actorUserId,
    });
    await expect(
      readLeaveEvidence(f.deps, actor, uuid(9)),
    ).rejects.toMatchObject({ code: 'WORK_LEAVE.SEPARATION_OF_DUTIES' });
  });

  it('BP-EMPLOYMENT-LEAVE-001 FR-012: the manual emergency record keeps minimum identity, survives an outage and reconciles to one request exactly once', async () => {
    const f = fakeDeps();
    await recordEmergencyLeave(f.deps, actor, {
      intent_id: uuid(1),
      staff_id: STAFF_ID,
      start_date: '2026-04-06',
      end_date: '2026-04-07',
    });
    const data =
      f.prisma.manual_emergency_leave_records.create.mock.calls[0][0].data;
    expect(Object.keys(data).sort()).toEqual([
      'end_date',
      'intent_id',
      'organization_id',
      'recorded_by',
      'staff_id',
      'start_date',
      'tenant_id',
    ]);
    const rec = {
      id: uuid(60),
      organization_id: ORG,
      staff_id: STAFF_ID,
      start_date: new Date('2026-04-06'),
      end_date: new Date('2026-04-07'),
      reconciled_request_id: null,
    };
    f.prisma.manual_emergency_leave_records.findFirst.mockResolvedValue(rec);
    f.prisma.leave_requests.findFirst.mockResolvedValue({
      id: uuid(9),
      start_date: new Date('2026-04-06'),
      end_date: new Date('2026-04-06'),
    });
    await reconcileEmergencyLeave(f.deps, actor, uuid(60), {
      intent_id: uuid(2),
      leave_request_id: uuid(9),
    });
    expect(
      f.prisma.manual_emergency_leave_records.updateMany.mock.calls[0][0].where,
    ).toMatchObject({
      id: uuid(60),
      reconciled_request_id: null,
      tenant_id: TENANT,
    });
    f.prisma.manual_emergency_leave_records.updateMany.mockResolvedValue({
      count: 0,
    });
    await expect(
      reconcileEmergencyLeave(f.deps, actor, uuid(60), {
        intent_id: uuid(3),
        leave_request_id: uuid(9),
      }),
    ).rejects.toMatchObject({ code: 'WORK_LEAVE.STATE.INVALID' });
    f.prisma.leave_requests.findFirst.mockResolvedValue({
      id: uuid(9),
      start_date: new Date('2026-05-01'),
      end_date: new Date('2026-05-01'),
    });
    await expect(
      reconcileEmergencyLeave(f.deps, actor, uuid(60), {
        intent_id: uuid(4),
        leave_request_id: uuid(9),
      }),
    ).rejects.toMatchObject({ code: 'WORK_LEAVE.DECISION.INVALID' });
  });

  describe('assessments', () => {
    const criteria = {
      id: uuid(70),
      state: 'PUBLISHED',
      purpose: 'DEVELOPMENT',
      organization_id: ORG,
      permitted_sources: ['LESSON_OBSERVATION', 'ABSENCE'],
      criteria: [{ code: 'PLANNING', description: 'Plans lessons' }],
    };
    const body = (over: Record<string, unknown> = {}) => ({
      intent_id: uuid(1),
      staff_id: STAFF_ID,
      purpose: 'DEVELOPMENT',
      criteria_version_id: uuid(70),
      source_refs: [{ kind: 'LESSON_OBSERVATION', ref: 'OBS-1', version: '1' }],
      ratings: [{ criterion_code: 'PLANNING', rating: 'LOW' }],
      reasons: 'Observed twice',
      ...over,
    });
    function assessor(conflicted: boolean | null = false, latestId = uuid(70)) {
      const f = fakeDeps({
        ports: { conflicts: { isConflicted: async () => conflicted } },
      });
      f.prisma.performance_criteria_versions.findFirst.mockImplementation(
        async (a: { where: { id?: string } }) =>
          a.where.id ? criteria : { id: latestId },
      );
      return f;
    }

    it('BP-EMPLOYMENT-PERFORMANCE-001 FR-013: a low rating with absence evidence writes only performance records and no pay, discipline or employment change', async () => {
      const f = assessor();
      const out = await recordAssessment(
        f.deps,
        actor,
        body({
          source_refs: [
            { kind: 'ABSENCE', ref: 'A-1', version: '2' },
            { kind: 'LESSON_OBSERVATION', ref: 'OBS-1', version: '1' },
          ],
        }),
      );
      expect(out).toMatchObject({ version: 1, corrects_version_id: null });
      expect(writtenModels(f.prisma).sort()).toEqual([
        'performance_assessment_versions',
        'performance_assessments',
      ]);
      expect(
        f.prisma.performance_assessment_versions.create.mock.calls[0][0].data,
      ).toMatchObject({
        criteria_version_id: uuid(70),
        reasons: 'Observed twice',
        assessor_user_id: actor.actorUserId,
      });
      for (const key of [
        'pay',
        'compensation',
        'promotion',
        'discipline',
        'termination',
        'salary',
      ]) {
        const g = assessor();
        await expect(
          recordAssessment(g.deps, actor, { ...body(), [key]: 'x' } as never),
        ).rejects.toMatchObject({ code: 'WORK_LEAVE.EFFECT.FORBIDDEN' });
        expect(writtenModels(g.prisma)).toEqual([]);
        expect(auditedTypes(g.audit)).toEqual([
          'work_leave_refusal:assessment.record.opaque_adverse_inference:WORK_LEAVE.EFFECT.FORBIDDEN',
        ]);
      }
      const health = assessor();
      await expect(
        recordAssessment(
          health.deps,
          actor,
          body({ source_refs: [{ kind: 'HEALTH', ref: 'H-1', version: '1' }] }),
        ),
      ).rejects.toMatchObject({ code: 'WORK_LEAVE.CRITERIA.STALE' });
    });

    it('BP-EMPLOYMENT-PERFORMANCE-001 FR-014: wrong purpose, conflict, stale criteria and a stale correction base refuse, replay keeps one assessment and a correction links the prior version', async () => {
      const wrongPurpose = assessor();
      await expect(
        recordAssessment(
          wrongPurpose.deps,
          actor,
          body({ purpose: 'PERFORMANCE_REVIEW' }),
        ),
      ).rejects.toMatchObject({ code: 'WORK_LEAVE.PURPOSE.MISMATCH' });
      await expect(
        recordAssessment(assessor(true).deps, actor, body()),
      ).rejects.toMatchObject({ code: 'WORK_LEAVE.CONFLICT_OF_INTEREST' });
      await expect(
        recordAssessment(assessor(null).deps, actor, body()),
      ).rejects.toMatchObject({ code: 'WORK_LEAVE.CONFLICT_OF_INTEREST' });
      await expect(
        recordAssessment(assessor(false, uuid(71)).deps, actor, body()),
      ).rejects.toMatchObject({ code: 'WORK_LEAVE.CRITERIA.STALE' });
      const replayDeps = assessor();
      replayDeps.prisma.performance_assessment_versions.findFirst.mockResolvedValue(
        {
          assessment_id: uuid(80),
          version: 1,
          corrects_version_id: null,
          request_digest: requestDigest(body()),
        },
      );
      await expect(
        recordAssessment(replayDeps.deps, actor, body()),
      ).resolves.toEqual({
        assessment_id: uuid(80),
        version: 1,
        corrects_version_id: null,
      });
      expect(
        replayDeps.prisma.performance_assessments.create,
      ).not.toHaveBeenCalled();
      const corr = assessor();
      corr.prisma.performance_assessments.findFirst.mockResolvedValue({
        id: uuid(80),
        current_version: 1,
      });
      corr.prisma.performance_assessment_versions.findFirst.mockImplementation(
        async (a: { where: { intent_id?: string } }) =>
          a.where.intent_id ? null : { id: uuid(81), version: 1 },
      );
      const fixed = await recordAssessment(
        corr.deps,
        actor,
        body({
          intent_id: uuid(2),
          assessment_id: uuid(80),
          expected_version: 1,
          reasons: 'Evidence re-read',
        }),
      );
      expect(fixed).toMatchObject({
        assessment_id: uuid(80),
        version: 2,
        corrects_version_id: uuid(81),
      });
      expect(
        corr.prisma.performance_assessments.updateMany.mock.calls[0][0].where,
      ).toMatchObject({
        id: uuid(80),
        tenant_id: TENANT,
        organization_id: ORG,
        current_version: 1,
      });
      const stale = assessor();
      stale.prisma.performance_assessments.findFirst.mockResolvedValue({
        id: uuid(80),
        current_version: 2,
      });
      await expect(
        recordAssessment(
          stale.deps,
          actor,
          body({
            intent_id: uuid(3),
            assessment_id: uuid(80),
            expected_version: 1,
          }),
        ),
      ).rejects.toMatchObject({ code: 'WORK_LEAVE.VERSION.STALE' });
      expect(
        stale.prisma.performance_assessment_versions.create,
      ).not.toHaveBeenCalled();
    });

    it('BP-EMPLOYMENT-PERFORMANCE-001 FR-014: the employee inspects the exact criteria, sources, reasons, responses and appeals of their own assessment only', async () => {
      const f = fakeDeps();
      f.prisma.staff.findFirst.mockResolvedValue({
        id: STAFF_ID,
        organization_id: ORG,
        user_id: actor.actorUserId,
      });
      f.prisma.performance_assessments.findFirst.mockResolvedValue({
        id: uuid(80),
        staff_id: STAFF_ID,
        organization_id: ORG,
        purpose: 'DEVELOPMENT',
        current_version: 1,
      });
      f.prisma.performance_assessment_versions.findMany.mockResolvedValue([
        {
          version: 1,
          criteria_version_id: uuid(70),
          source_refs: [
            { kind: 'LESSON_OBSERVATION', ref: 'OBS-1', version: '1' },
          ],
          ratings: [],
          reasons: 'Observed twice',
          corrects_version_id: null,
          created_at: new Date(),
        },
      ]);
      f.prisma.performance_assessment_responses.findMany.mockResolvedValue([
        {
          assessment_version: 1,
          kind: 'RESPONSE',
          body: 'I disagree',
          created_at: new Date(),
        },
      ]);
      const out = await readAssessment(f.deps, actor, uuid(80));
      expect(out.versions[0]).toMatchObject({
        criteria_version_id: uuid(70),
        reasons: 'Observed twice',
      });
      expect(out.responses[0]).toMatchObject({
        kind: 'RESPONSE',
        body: 'I disagree',
      });
      f.prisma.performance_assessments.findFirst.mockResolvedValue({
        id: uuid(80),
        staff_id: uuid(99),
        organization_id: ORG,
        purpose: 'DEVELOPMENT',
        current_version: 1,
      });
      const reader = fakeDeps({ granted: false });
      reader.prisma.performance_assessments.findFirst.mockResolvedValue({
        id: uuid(80),
        staff_id: uuid(99),
        organization_id: ORG,
        purpose: 'DEVELOPMENT',
        current_version: 1,
      });
      await expect(
        readAssessment(reader.deps, actor, uuid(80)),
      ).rejects.toMatchObject({ code: 'WORK_LEAVE.CAPABILITY.NOT_GRANTED' });
    });
  });

  describe('payroll', () => {
    const input = (over: Record<string, unknown> = {}) => ({
      intent_id: uuid(1),
      cohort_id: uuid(2),
      staff_id: STAFF_ID,
      source_kind: 'TIMESHEET' as const,
      source_timesheet_version_id: uuid(3),
      ...over,
    });
    function frozen(frozenFlag = true) {
      const f = fakeDeps({
        ports: {
          payroll: {
            cohort: async () => ({ frozen: frozenFlag, organization_id: ORG }),
          },
        },
      });
      f.prisma.timesheet_versions.findFirst.mockResolvedValue({
        timesheet_id: uuid(4),
        version: 2,
        state: 'APPROVED',
      });
      f.prisma.timesheets.findFirst.mockResolvedValue({ current_version: 2 });
      return f;
    }

    it('BP-PAYROLL-TIME-INPUT-001 FR-015: unapproved clock data has no input path and a prepared, superseded or unfrozen source is rejected', async () => {
      const base = {
        intent_id: uuid(1),
        cohort_id: uuid(2),
        staff_id: STAFF_ID,
      };
      const clock = plainToInstance(WorkLeavePayrollTimeInputDto, {
        ...base,
        source_kind: 'OBSERVATION',
        source_observation_id: uuid(5),
      });
      const props = (
        await validate(clock, { whitelist: true, forbidNonWhitelisted: true })
      ).map((e) => e.property);
      expect(props).toEqual(
        expect.arrayContaining(['source_kind', 'source_observation_id']),
      );
      const sheet = plainToInstance(WorkLeavePayrollTimeInputDto, {
        ...base,
        source_kind: 'TIMESHEET',
        source_timesheet_version_id: uuid(3),
      });
      expect(
        await validate(sheet, { whitelist: true, forbidNonWhitelisted: true }),
      ).toEqual([]);
      const f = frozen();
      f.prisma.timesheet_versions.findFirst.mockResolvedValue({
        timesheet_id: uuid(4),
        version: 1,
        state: 'PREPARED',
      });
      await expect(
        admitPayrollTimeInput(f.deps, actor, input()),
      ).rejects.toMatchObject({ code: 'WORK_LEAVE.SOURCE.NOT_APPROVED' });
      const old = frozen();
      old.prisma.timesheets.findFirst.mockResolvedValue({ current_version: 3 });
      await expect(
        admitPayrollTimeInput(old.deps, actor, input()),
      ).rejects.toMatchObject({ code: 'WORK_LEAVE.VERSION.CONFLICT' });
      await expect(
        admitPayrollTimeInput(frozen(false).deps, actor, input()),
      ).rejects.toMatchObject({ code: 'WORK_LEAVE.COHORT.NOT_FROZEN' });
      for (const g of [f, old])
        expect(g.prisma.payroll_time_inputs.create).not.toHaveBeenCalled();
      expect(auditedTypes(f.audit)).toEqual([
        'work_leave_refusal:payroll.input:WORK_LEAVE.SOURCE.NOT_APPROVED',
      ]);
    });

    it('BP-PAYROLL-TIME-INPUT-001 FR-015: an approved leave decision enters once, a rejected or superseded one does not and a later correction is an attributable adjustment', async () => {
      const leave = (outcome: string, requestVersion: number) => {
        const f = frozen();
        f.prisma.leave_decisions.findFirst.mockResolvedValue({
          leave_request_id: uuid(9),
          request_version: 1,
          outcome,
        });
        f.prisma.leave_requests.findFirst.mockResolvedValue({
          version: requestVersion,
        });
        return f;
      };
      const body = input({
        source_kind: 'LEAVE',
        source_timesheet_version_id: undefined,
        source_leave_decision_id: uuid(5),
      });
      const ok = leave('APPROVED', 2);
      await admitPayrollTimeInput(ok.deps, actor, body);
      expect(
        ok.prisma.payroll_time_inputs.create.mock.calls[0][0].data,
      ).toMatchObject({
        source_kind: 'LEAVE',
        source_leave_decision_id: uuid(5),
        source_timesheet_version_id: null,
        admitted_by: actor.actorUserId,
        adjusts_id: null,
        tenant_id: TENANT,
        organization_id: ORG,
      });
      await expect(
        admitPayrollTimeInput(leave('REJECTED', 2).deps, actor, body),
      ).rejects.toMatchObject({ code: 'WORK_LEAVE.SOURCE.NOT_APPROVED' });
      await expect(
        admitPayrollTimeInput(leave('APPROVED', 3).deps, actor, body),
      ).rejects.toMatchObject({ code: 'WORK_LEAVE.VERSION.CONFLICT' });
      const dup = frozen();
      dup.prisma.payroll_time_inputs.findFirst.mockImplementation(
        async (a: { where: { intent_id?: string; id?: string } }) =>
          a.where.intent_id ? null : { id: uuid(60) },
      );
      await expect(
        admitPayrollTimeInput(dup.deps, actor, input({ intent_id: uuid(7) })),
      ).rejects.toMatchObject({ code: 'WORK_LEAVE.VERSION.CONFLICT' });
      await admitPayrollTimeInput(
        dup.deps,
        actor,
        input({ intent_id: uuid(8), adjusts_id: uuid(60) }),
      );
      expect(
        dup.prisma.payroll_time_inputs.create.mock.calls[0][0].data,
      ).toMatchObject({ adjusts_id: uuid(60), admitted_by: actor.actorUserId });
      expect(auditedTypes(dup.audit)).toContain('payroll.input.adjusted');
      const foreign = frozen();
      foreign.deps.ports.payroll.cohort = async () => ({
        frozen: true,
        organization_id: uuid(0xbad),
      });
      await expect(
        admitPayrollTimeInput(
          foreign.deps,
          actor,
          input({ intent_id: uuid(9) }),
        ),
      ).rejects.toMatchObject({ code: 'WORK_LEAVE.NOT_FOUND' });
    });
  });
});
