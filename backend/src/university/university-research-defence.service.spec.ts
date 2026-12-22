import {
  governedResearchFixture,
  publishedResearchPolicies,
} from './university-governance-readers.spec-helper';
import { auditFactsFake } from '../audit/integrity/testing/audit-facts.spec-helper';
import { Test, TestingModule } from '@nestjs/testing';
import { validate } from 'class-validator';
import { UniversityResearchDefenceService } from './university-research-defence.service';
import { UniversityResearchDecisionService } from './university-research-decision.service';
import { UniversityResearchCapabilityService } from './university-research-capability.service';
import { PrismaService } from '../prisma/prisma.service';
import { ErrorCode } from '../common/errors/error-codes';
import { universityTestContext } from './university-test-context.spec-helper';
import {
  IssueDecisionDto,
  RecordDefenceDto,
} from './dto/university-research-defence.dto';
import {
  decisionDigest,
  defenceDigest,
} from './university-research-defence.helper';

/**
 * FR-014 / US-77.7 - defence record and reasoned decision through the real write
 * paths (UniversityResearchDefenceService and UniversityResearchDecisionService),
 * with the DTO validation the controller applies. A defence binds to a school-local
 * defence interval and a vocabulary version; a decision is issued only by the
 * appointed examiner, with an approved label, on an attended defence.
 */
const TENANT = 'tenant-1';
const USER = 'user-1';
const ORG = 'org-a';
const PROJECT = '11111111-1111-4111-8111-111111111111';
const STUDENT = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const PROGRAMME = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const SUPERVISOR = '33333333-3333-4333-8333-333333333333';
const STAFF = '12121212-1212-4121-8121-121212121212';
const OTHER_STAFF = '13131313-1313-4131-8131-131313131313';
const INTERVAL = '14141414-1414-4141-8141-141414141414';
const RECORD = '15151515-1515-4151-8151-151515151515';
const DEFENCE_INTENT = '44444444-4444-4444-8444-444444444444';
const DECISION_INTENT = '55555555-5555-4555-8555-555555555555';
const VOCAB = 'v2';
const REGISTRAR = universityTestContext(TENANT, USER, 'registrar', ORG);
const EXAMINER = universityTestContext(TENANT, USER, 'examiner', ORG);

const project = {
  id: PROJECT,
  supervisor_id: SUPERVISOR,
  proposal_version: 2,
  student_program_enrollments: {
    student_id: STUDENT,
    program_id: PROGRAMME,
    programs: { organization_id: ORG },
  },
};

const interval = {
  id: INTERVAL,
  starts_at: new Date('2026-12-01T08:00:00Z'),
  ends_at: new Date('2026-12-01T10:00:00Z'),
  timezone: 'Africa/Lusaka',
  timezone_rule_version: '2026a',
};

const vocabularyRow = {
  version: VOCAB,
  labels: ['pass', 'pass_with_revisions'],
};

function defenceDto(value: Partial<RecordDefenceDto> = {}): RecordDefenceDto {
  return Object.assign(new RecordDefenceDto(), {
    intent_id: DEFENCE_INTENT,
    defence_interval_id: INTERVAL,
    attendance: 'attended',
    accommodation: 'none',
    vocabulary_version: VOCAB,
    ...value,
  });
}

function decisionDto(value: Partial<IssueDecisionDto> = {}): IssueDecisionDto {
  return Object.assign(new IssueDecisionDto(), {
    intent_id: DECISION_INTENT,
    defence_record_id: RECORD,
    label: 'pass',
    reasons: ['Method is sound'],
    ...value,
  });
}

function defenceRow(overrides: Record<string, unknown> = {}) {
  return {
    id: RECORD,
    project_id: PROJECT,
    calendar_interval_id: INTERVAL,
    attendance: 'attended',
    accommodation: 'none',
    vocabulary_version: VOCAB,
    intent_id: DEFENCE_INTENT,
    intent_digest: defenceDigest(PROJECT, defenceDto()),
    created_at: new Date('2026-12-01T11:00:00Z'),
    ...overrides,
  };
}

function grants() {
  return [
    {
      id: 'capability-fixture',
      organization_id: ORG,
      valid_from: new Date('2020-01-01T00:00:00Z'),
      valid_to: null,
      revoked_at: null,
    },
  ];
}

describe('FR-014 / US-77.7 defence and decision', () => {
  const mockTx = {
    $queryRaw: jest.fn(),
    research_calendar_intervals: { findFirst: jest.fn() },
    ...publishedResearchPolicies(),
    decision_vocabularies: { findFirst: jest.fn() },
    research_defence_records: { findFirst: jest.fn(), create: jest.fn() },
    research_examination_decisions: { create: jest.fn() },
    ...auditFactsFake(),
    audit_logs: { create: jest.fn() },
    capstone_rules: { findFirst: jest.fn(), count: jest.fn() },
  };

  const mockPrisma = {
    research_projects: { findFirst: jest.fn() },
    ...governedResearchFixture(),
    research_capability_grants: { findMany: jest.fn() },
    research_defence_records: { findFirst: jest.fn() },
    research_examination_decisions: { findFirst: jest.fn() },
    staff: { findFirst: jest.fn() },
    examiner_appointments: { findFirst: jest.fn() },
    ...auditFactsFake(),
    audit_logs: { create: jest.fn() },
    $transaction: jest.fn(),
  };

  let defences: UniversityResearchDefenceService;
  let decisions: UniversityResearchDecisionService;

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UniversityResearchDefenceService,
        UniversityResearchDecisionService,
        UniversityResearchCapabilityService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();
    defences = module.get(UniversityResearchDefenceService);
    decisions = module.get(UniversityResearchDecisionService);
    mockPrisma.research_projects.findFirst.mockResolvedValue(project);
    mockPrisma.research_capability_grants.findMany.mockResolvedValue(grants());
    mockPrisma.research_defence_records.findFirst.mockResolvedValue(null);
    mockPrisma.research_examination_decisions.findFirst.mockResolvedValue(null);
    mockPrisma.staff.findFirst.mockResolvedValue({ id: STAFF });
    mockPrisma.examiner_appointments.findFirst.mockResolvedValue({
      examiner_id: STAFF,
    });
    mockPrisma.$transaction.mockImplementation(
      async (fn: (tx: unknown) => unknown) => fn(mockTx),
    );
    mockTx.$queryRaw.mockResolvedValue([{ id: PROJECT }]);
    // Published as not a capstone programme, so the gate does not apply.
    mockTx.research_policy_events.findFirst.mockResolvedValue({
      id: 'publication-1',
      transition: 'publish',
      valid_to: null,
      payload: { classification: 'non_capstone' },
    });
    mockTx.research_calendar_intervals.findFirst.mockResolvedValue(interval);
    mockTx.decision_vocabularies.findFirst.mockResolvedValue(vocabularyRow);
    mockTx.research_defence_records.findFirst.mockResolvedValue(defenceRow());
    mockTx.research_defence_records.create.mockImplementation(
      async ({ data }: { data: Record<string, unknown> }) => ({
        id: RECORD,
        created_at: new Date('2026-12-01T11:00:00Z'),
        ...data,
      }),
    );
    mockTx.research_examination_decisions.create.mockImplementation(
      async ({ data }: { data: Record<string, unknown> }) => ({
        id: '16161616-1616-4161-8161-161616161616',
        created_at: new Date('2026-12-01T12:00:00Z'),
        ...data,
      }),
    );
  });

  describe('FR-014 defence record', () => {
    it('refuses a vocabulary that has no publication in force', async () => {
      mockTx.research_policy_events.findFirst.mockResolvedValueOnce(null);
      await expect(
        defences.record(REGISTRAR, PROJECT, defenceDto()),
      ).rejects.toMatchObject({
        response: { code: ErrorCode.RESEARCH_RULE_NOT_CONFIGURED },
      });
      expect(mockTx.decision_vocabularies.findFirst).not.toHaveBeenCalled();
      expect(mockTx.research_defence_records.create).not.toHaveBeenCalled();
    });

    it('FR-014 records an attended defence against its school-local interval, bound to the vocabulary version', async () => {
      const view = await defences.record(REGISTRAR, PROJECT, defenceDto());

      expect(mockTx.research_defence_records.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          calendar_interval_id: INTERVAL,
          attendance: 'attended',
          accommodation: 'none',
          vocabulary_version: VOCAB,
        }),
      });
      expect(view).toMatchObject({
        defence_interval_id: INTERVAL,
        attendance: 'attended',
      });
      expect(mockTx.audit_logs.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          action: 'research.defence.recorded',
          status: 'success',
        }),
      });
    });

    it('FR-014 without a configured vocabulary version refuses RULE_NOT_CONFIGURED and writes nothing', async () => {
      mockTx.decision_vocabularies.findFirst.mockResolvedValue(null);

      await expect(
        defences.record(REGISTRAR, PROJECT, defenceDto()),
      ).rejects.toMatchObject({ code: ErrorCode.RESEARCH_RULE_NOT_CONFIGURED });
      expect(mockTx.research_defence_records.create).not.toHaveBeenCalled();
    });

    it('FR-014 an interval with an unknown school timezone is refused RESEARCH.INTERVAL.INVALID', async () => {
      mockTx.research_calendar_intervals.findFirst.mockResolvedValue({
        ...interval,
        timezone: 'Not/AZone',
      });

      await expect(
        defences.record(REGISTRAR, PROJECT, defenceDto()),
      ).rejects.toMatchObject({ code: ErrorCode.RESEARCH_INTERVAL_INVALID });
      expect(mockTx.research_defence_records.create).not.toHaveBeenCalled();
    });

    it('FR-014 an interval that is not a defence interval of this project is refused', async () => {
      mockTx.research_calendar_intervals.findFirst.mockResolvedValue(null);

      await expect(
        defences.record(REGISTRAR, PROJECT, defenceDto()),
      ).rejects.toMatchObject({ code: ErrorCode.RESEARCH_INTERVAL_INVALID });
      expect(mockTx.research_defence_records.create).not.toHaveBeenCalled();
    });

    it('FR-014 blank accommodation is refused RESEARCH.DEFENCE.ACCOMMODATION_REQUIRED', async () => {
      await expect(
        defences.record(
          REGISTRAR,
          PROJECT,
          defenceDto({ accommodation: '   ' }),
        ),
      ).rejects.toMatchObject({
        code: ErrorCode.RESEARCH_DEFENCE_ACCOMMODATION_REQUIRED,
      });
      expect(mockTx.research_defence_records.create).not.toHaveBeenCalled();
    });

    it('FR-014 a caller without the examiner capability is refused RESEARCH.AUTHORITY.MISSING', async () => {
      mockPrisma.research_capability_grants.findMany.mockResolvedValue([]);

      await expect(
        defences.record(REGISTRAR, PROJECT, defenceDto()),
      ).rejects.toMatchObject({
        code: ErrorCode.RESEARCH_AUTHORITY_MISSING,
        details: { missingCapability: 'research.examiner.appoint' },
      });
      expect(mockPrisma.$transaction).not.toHaveBeenCalled();
    });

    it('FR-014 a replayed intent with the same bytes returns the committed defence without a transaction', async () => {
      mockPrisma.research_defence_records.findFirst.mockResolvedValue(
        defenceRow(),
      );

      const view = await defences.record(REGISTRAR, PROJECT, defenceDto());

      expect(view).toMatchObject({ defence_interval_id: INTERVAL });
      expect(mockPrisma.$transaction).not.toHaveBeenCalled();
    });

    it('FR-014 DTO: attendance must be one of the closed values and the interval a UUID', async () => {
      expect(await validate(defenceDto())).toHaveLength(0);
      expect(
        await validate(Object.assign(defenceDto(), { attendance: 'maybe' })),
      ).not.toHaveLength(0);
      expect(
        await validate(defenceDto({ defence_interval_id: 'not-a-uuid' })),
      ).not.toHaveLength(0);
    });
  });

  describe('US-77.7 reasoned decision', () => {
    it('US-77.7 the appointed examiner issues a reasoned decision whose label is in the bound vocabulary', async () => {
      const view = await decisions.issue(EXAMINER, PROJECT, decisionDto());

      expect(mockTx.research_examination_decisions.create).toHaveBeenCalledWith(
        {
          data: expect.objectContaining({
            defence_record_id: RECORD,
            label: 'pass',
            vocabulary_version: VOCAB,
            reasons: ['Method is sound'],
          }),
        },
      );
      expect(view).toMatchObject({ label: 'pass', vocabulary_version: VOCAB });
      expect(mockTx.audit_logs.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          action: 'research.decision.issued',
          status: 'success',
        }),
      });
    });

    it('US-77.7 a label outside the bound vocabulary is refused DECISION_LABEL_NOT_APPROVED and writes nothing', async () => {
      await expect(
        decisions.issue(
          EXAMINER,
          PROJECT,
          decisionDto({ label: 'distinction' }),
        ),
      ).rejects.toMatchObject({
        code: ErrorCode.RESEARCH_DECISION_LABEL_NOT_APPROVED,
      });
      expect(
        mockTx.research_examination_decisions.create,
      ).not.toHaveBeenCalled();
    });

    it('US-77.7 scheduling or missing attendance alone never produces a decision (OUTCOME_NOT_ISSUED)', async () => {
      mockTx.research_defence_records.findFirst.mockResolvedValue(
        defenceRow({ attendance: 'not_recorded' }),
      );

      await expect(
        decisions.issue(EXAMINER, PROJECT, decisionDto()),
      ).rejects.toMatchObject({ code: ErrorCode.RESEARCH_OUTCOME_NOT_ISSUED });
      expect(
        mockTx.research_examination_decisions.create,
      ).not.toHaveBeenCalled();
    });

    it('US-77.7 a caller who is not the latest appointed examiner is refused before any committed decision is returned', async () => {
      mockPrisma.staff.findFirst.mockResolvedValue({ id: OTHER_STAFF });
      mockPrisma.research_examination_decisions.findFirst.mockResolvedValue({
        id: '16161616-1616-4161-8161-161616161616',
        intent_id: DECISION_INTENT,
        intent_digest: decisionDigest(PROJECT, decisionDto()),
      });

      await expect(
        decisions.issue(EXAMINER, PROJECT, decisionDto()),
      ).rejects.toMatchObject({ code: ErrorCode.RESEARCH_AUTHORITY_MISSING });
      expect(
        mockPrisma.research_examination_decisions.findFirst,
      ).not.toHaveBeenCalled();
      expect(mockPrisma.$transaction).not.toHaveBeenCalled();
    });

    it('US-77.7 with no vocabulary configured for the bound version the decision refuses RULE_NOT_CONFIGURED', async () => {
      mockTx.decision_vocabularies.findFirst.mockResolvedValue(null);

      await expect(
        decisions.issue(EXAMINER, PROJECT, decisionDto()),
      ).rejects.toMatchObject({ code: ErrorCode.RESEARCH_RULE_NOT_CONFIGURED });
      expect(
        mockTx.research_examination_decisions.create,
      ).not.toHaveBeenCalled();
    });

    it('US-77.7 a replayed intent with the same label and reasons returns the committed decision without a transaction', async () => {
      mockPrisma.research_examination_decisions.findFirst.mockResolvedValue({
        id: '16161616-1616-4161-8161-161616161616',
        project_id: PROJECT,
        defence_record_id: RECORD,
        label: 'pass',
        vocabulary_version: VOCAB,
        created_at: new Date('2026-12-01T12:00:00Z'),
        intent_id: DECISION_INTENT,
        intent_digest: decisionDigest(PROJECT, decisionDto()),
      });

      const view = await decisions.issue(EXAMINER, PROJECT, decisionDto());

      expect(view).toMatchObject({ label: 'pass' });
      expect(mockPrisma.$transaction).not.toHaveBeenCalled();
    });

    it('US-77.7 DTO: a decision must carry at least one reason', async () => {
      expect(await validate(decisionDto({ reasons: [] }))).not.toHaveLength(0);
      expect(await validate(decisionDto())).toHaveLength(0);
    });
  });
});
