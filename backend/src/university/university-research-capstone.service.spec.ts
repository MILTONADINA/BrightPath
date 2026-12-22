import {
  governedResearchFixture,
  publishedResearchPolicies,
} from './university-governance-readers.spec-helper';
import { auditFactsFake } from '../audit/integrity/testing/audit-facts.spec-helper';
import 'reflect-metadata';
import { Test, TestingModule } from '@nestjs/testing';
import { PrismaService } from '../prisma/prisma.service';
import { ErrorCode } from '../common/errors/error-codes';
import { universityTestContext } from './university-test-context.spec-helper';
import { UniversityResearchAccessService } from './university-research-access.service';
import { UniversityResearchCapstoneService } from './university-research-capstone.service';
import { UniversityResearchDefenceService } from './university-research-defence.service';
import { UniversityResearchCapabilityService } from './university-research-capability.service';
import { RecordDefenceDto } from './dto/university-research-defence.dto';

/**
 * FR-020 / FR-021 / US-77.12 - capstone rules, progression and award gating through
 * UniversityResearchCapstoneService (the status route) and the presentation write
 * (UniversityResearchDefenceService). No rule means no default; the level label is
 * never an input; a missing predecessor leaves the presentation pending; the award
 * contributes only through the exact published rule.
 */
const TENANT = 'tenant-1';
const ORG = 'org-a';
const PROJECT = '11111111-1111-4111-8111-111111111111';
const SUPERVISOR = 'staff-sup';
const PROGRAMME = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const INTERVAL = '14141414-1414-4141-8141-141414141414';
const DEFENCE_INTENT = '44444444-4444-4444-8444-444444444444';
const SUPERVISION = universityTestContext(TENANT, 'user-1', 'hod', ORG);
const REGISTRAR = universityTestContext(TENANT, 'user-2', 'registrar', ORG);

const project = {
  id: PROJECT,
  supervisor_id: SUPERVISOR,
  proposal_version: 2,
  student_program_enrollments: {
    student_id: 'student-1',
    program_id: PROGRAMME,
    programs: { organization_id: ORG },
  },
};

function ruleRow(overrides: Record<string, unknown> = {}) {
  return {
    version: 3,
    duration_days: 90,
    examiner_requirement: 'none',
    required_authorities: ['ethics'],
    award_includes_assessment: true,
    ...overrides,
  };
}

describe('FR-020 / FR-021 / US-77.12 capstone (status route and presentation write)', () => {
  let status: UniversityResearchCapstoneService;
  let defences: UniversityResearchDefenceService;

  const counts = {
    research_proposal_versions: { count: jest.fn() },
    supervisor_assignments: { count: jest.fn() },
    research_progress_records: { count: jest.fn() },
    research_thesis_submissions: { count: jest.fn() },
    research_ethics_approvals: { count: jest.fn() },
    research_results: { count: jest.fn() },
  };
  const mockTx = {
    $queryRaw: jest.fn(),
    ...counts,
    ...publishedResearchPolicies(),
    capstone_rules: { findFirst: jest.fn(), count: jest.fn() },
    research_defence_records: { count: jest.fn(), create: jest.fn() },
    research_calendar_intervals: { findFirst: jest.fn() },
    decision_vocabularies: { findFirst: jest.fn() },
    ...auditFactsFake(),
    audit_logs: { create: jest.fn() },
  };
  const mockPrisma = {
    ...mockTx,
    research_projects: { findFirst: jest.fn() },
    ...governedResearchFixture(),
    research_capability_grants: { findMany: jest.fn() },
    research_defence_records: {
      count: jest.fn(),
      findFirst: jest.fn(),
    },
    staff: { findFirst: jest.fn() },
    research_panel_members: { findFirst: jest.fn() },
    $transaction: jest.fn(),
  };

  function steps(done: string[]) {
    counts.research_proposal_versions.count.mockResolvedValue(
      done.includes('proposal') ? 1 : 0,
    );
    counts.supervisor_assignments.count.mockResolvedValue(
      done.includes('supervisor_assignment') ? 1 : 0,
    );
    counts.research_progress_records.count.mockResolvedValue(
      done.includes('research_or_development') ? 1 : 0,
    );
    counts.research_thesis_submissions.count.mockResolvedValue(
      done.includes('report_submission') ? 1 : 0,
    );
    mockTx.research_defence_records.count.mockResolvedValue(
      done.includes('presentation') ? 1 : 0,
    );
    mockPrisma.research_defence_records.count.mockResolvedValue(
      done.includes('presentation') ? 1 : 0,
    );
  }

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UniversityResearchCapstoneService,
        UniversityResearchAccessService,
        UniversityResearchDefenceService,
        UniversityResearchCapabilityService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();
    status = module.get(UniversityResearchCapstoneService);
    defences = module.get(UniversityResearchDefenceService);
    mockPrisma.research_projects.findFirst.mockResolvedValue(project);
    mockPrisma.staff.findFirst.mockResolvedValue({ id: SUPERVISOR });
    mockPrisma.research_panel_members.findFirst.mockResolvedValue(null);
    mockPrisma.research_capability_grants.findMany.mockResolvedValue([
      {
        id: 'capability-fixture',
        organization_id: ORG,
        valid_from: new Date('2020-01-01T00:00:00Z'),
        valid_to: null,
        revoked_at: null,
      },
    ]);
    mockPrisma.research_defence_records.findFirst.mockResolvedValue(null);
    mockPrisma.$transaction.mockImplementation(
      async (fn: (tx: unknown) => unknown) => fn(mockTx),
    );
    mockTx.$queryRaw.mockResolvedValue([{ id: PROJECT }]);
    mockTx.capstone_rules.findFirst.mockResolvedValue(ruleRow());
    mockTx.capstone_rules.count.mockResolvedValue(1);
    counts.research_ethics_approvals.count.mockResolvedValue(1);
    counts.research_results.count.mockResolvedValue(0);
    steps([
      'proposal',
      'supervisor_assignment',
      'research_or_development',
      'report_submission',
    ]);
    mockTx.research_calendar_intervals.findFirst.mockResolvedValue({
      id: INTERVAL,
      starts_at: new Date('2026-12-01T08:00:00Z'),
      ends_at: new Date('2026-12-01T10:00:00Z'),
      timezone: 'Africa/Lusaka',
      timezone_rule_version: '2026a',
    });
    mockTx.decision_vocabularies.findFirst.mockResolvedValue({ version: 'v2' });
    mockTx.research_defence_records.create.mockImplementation(
      async ({ data }: { data: Record<string, unknown> }) => ({
        id: '15151515-1515-4151-8151-151515151515',
        created_at: new Date('2026-12-01T11:00:00Z'),
        ...data,
      }),
    );
  });

  const defenceDto = () =>
    Object.assign(new RecordDefenceDto(), {
      intent_id: DEFENCE_INTENT,
      defence_interval_id: INTERVAL,
      attendance: 'attended',
      accommodation: 'none',
      vocabulary_version: 'v2',
    });

  it('FR-020 refuses every capstone activity when no rule is current, with no default duration or examiner requirement', async () => {
    mockTx.capstone_rules.findFirst.mockResolvedValue(null);

    const view = await status.status(SUPERVISION, PROJECT);

    expect(view).toMatchObject({
      rule_version: null,
      activity: { allowed: false, code: 'RULE_NOT_CONFIGURED' },
      award_contributes: false,
    });
  });

  it('FR-020 treats an undecided duration or examiner requirement as not configured, never a default', async () => {
    for (const field of ['duration_days', 'examiner_requirement']) {
      mockTx.capstone_rules.findFirst.mockResolvedValue(
        ruleRow({ [field]: null }),
      );
      const view = await status.status(SUPERVISION, PROJECT);
      expect(view.activity).toMatchObject({
        allowed: false,
        code: 'RULE_NOT_CONFIGURED',
      });
    }
  });

  it('FR-020 blocks the activity on a missing required authority whatever the level label', async () => {
    counts.research_ethics_approvals.count.mockResolvedValue(0);

    const view = await status.status(SUPERVISION, PROJECT);

    expect(view.activity).toEqual({
      allowed: false,
      code: 'AUTHORITY_MISSING',
      missing: ['ethics'],
    });
  });

  it('FR-021 leaves a step pending while a predecessor is not done and opens only the next step', async () => {
    steps(['proposal']);

    const view = await status.status(SUPERVISION, PROJECT);

    expect(view.steps).toEqual({
      proposal: 'done',
      supervisor_assignment: 'open',
      research_or_development: 'pending',
      report_submission: 'pending',
      presentation: 'pending',
    });
  });

  it('US-77.12 contributes to the award only when the published rule includes the assessment and an approved result exists', async () => {
    steps([
      'proposal',
      'supervisor_assignment',
      'research_or_development',
      'report_submission',
      'presentation',
    ]);
    counts.research_results.count.mockResolvedValue(1);
    expect((await status.status(SUPERVISION, PROJECT)).award_contributes).toBe(
      true,
    );

    counts.research_results.count.mockResolvedValue(0);
    expect((await status.status(SUPERVISION, PROJECT)).award_contributes).toBe(
      false,
    );

    counts.research_results.count.mockResolvedValue(1);
    for (const included of [false, null]) {
      mockTx.capstone_rules.findFirst.mockResolvedValue(
        ruleRow({ award_includes_assessment: included }),
      );
      expect(
        (await status.status(SUPERVISION, PROJECT)).award_contributes,
      ).toBe(false);
    }
  });

  it('FR-022 answers a caller without a live supervision relationship with AUTHORITY_MISSING and reads no capstone record', async () => {
    mockPrisma.staff.findFirst.mockResolvedValue({ id: 'someone-else' });

    await expect(status.status(SUPERVISION, PROJECT)).rejects.toMatchObject({
      response: expect.objectContaining({
        code: ErrorCode.RESEARCH_AUTHORITY_MISSING,
      }),
    });
    expect(mockTx.capstone_rules.findFirst).not.toHaveBeenCalled();
  });

  it('FR-021 refuses the presentation write while a predecessor is pending, audits the denial and writes no record', async () => {
    steps(['proposal', 'supervisor_assignment']);

    await expect(
      defences.record(REGISTRAR, PROJECT, defenceDto()),
    ).rejects.toMatchObject({
      response: expect.objectContaining({
        code: ErrorCode.RESEARCH_CAPSTONE_STEP_PENDING,
      }),
    });
    expect(mockTx.research_defence_records.create).not.toHaveBeenCalled();
    expect(mockTx.audit_logs.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        action: 'research.defence.denied',
        status: 'denied',
      }),
    });
  });

  it('FR-020 refuses the presentation write when a required authority is missing or the rule is undecided', async () => {
    counts.research_ethics_approvals.count.mockResolvedValue(0);
    await expect(
      defences.record(REGISTRAR, PROJECT, defenceDto()),
    ).rejects.toMatchObject({
      response: expect.objectContaining({
        code: ErrorCode.RESEARCH_AUTHORITY_MISSING,
      }),
    });

    counts.research_ethics_approvals.count.mockResolvedValue(1);
    mockTx.capstone_rules.findFirst.mockResolvedValue(
      ruleRow({ duration_days: null }),
    );
    await expect(
      defences.record(REGISTRAR, PROJECT, defenceDto()),
    ).rejects.toMatchObject({
      response: expect.objectContaining({
        code: ErrorCode.RESEARCH_RULE_NOT_CONFIGURED,
      }),
    });
    expect(mockTx.research_defence_records.create).not.toHaveBeenCalled();
  });

  it('FR-020 refuses when no capstone publication is in force (absence is not a non-capstone programme)', async () => {
    mockTx.research_policy_events.findFirst.mockResolvedValueOnce({
      id: 'vocabulary-publication',
      transition: 'publish',
      valid_to: null,
      payload: {},
    });
    mockTx.research_policy_events.findFirst.mockResolvedValueOnce(null);

    await expect(
      defences.record(REGISTRAR, PROJECT, defenceDto()),
    ).rejects.toMatchObject({
      response: expect.objectContaining({
        code: ErrorCode.RESEARCH_RULE_NOT_CONFIGURED,
      }),
    });
  });

  it('FR-021 records the presentation once every predecessor is done and the rule and authorities hold', async () => {
    const view = await defences.record(REGISTRAR, PROJECT, defenceDto());

    expect(view).toMatchObject({ attendance: 'attended' });
    expect(mockTx.research_defence_records.create).toHaveBeenCalledTimes(1);
  });

  it('FR-020 does not gate a programme published as non-capstone', async () => {
    mockTx.research_policy_events.findFirst.mockResolvedValueOnce({
      id: 'vocabulary-publication',
      transition: 'publish',
      valid_to: null,
      payload: {},
    });
    mockTx.research_policy_events.findFirst.mockResolvedValueOnce({
      id: 'capstone-publication',
      transition: 'publish',
      valid_to: null,
      payload: { classification: 'non_capstone' },
    });
    steps([]);

    const view = await defences.record(REGISTRAR, PROJECT, defenceDto());

    expect(view).toMatchObject({ attendance: 'attended' });
    expect(mockTx.capstone_rules.findFirst).not.toHaveBeenCalled();
  });
});
