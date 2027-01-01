import { academicProgramme } from './academic-programme.spec-helper';
import { auditFactsFake } from '../audit/integrity/testing/audit-facts.spec-helper';
import 'reflect-metadata';
import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { UniversityResearchProgressService } from './university-research-progress.service';
import { UniversityResearchProgressRuleService } from './university-research-progress-rule.service';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { universityTestContext } from './university-test-context.spec-helper';
import { progressDigest } from './university-research-progress.helper';
import {
  CreateProgressCheckInDto,
  CreateProgressRuleDto,
} from './dto/university-research-progress.dto';

/**
 * FR-008 / US-77.4 - supervision check-ins at the programme's own frequency,
 * exercised through UniversityResearchProgressService (the real write path).
 */
describe('FR-008 progress check-ins (UniversityResearchProgressService)', () => {
  let service: UniversityResearchProgressService;
  let ruleService: UniversityResearchProgressRuleService;

  const TENANT = 'tenant-1';
  const USER = 'user-1';
  const ORG = 'org-a';
  const PROGRAMME = 'prog-1';
  const PROJECT = 'proj-1';
  const SUPERVISOR = 'staff-sup';
  const INTENT = '33333333-3333-4333-8333-333333333333';
  const CONTEXT = universityTestContext(TENANT, USER, 'hod', ORG);
  const DAY_MS = 24 * 60 * 60 * 1000;

  const project = {
    id: PROJECT,
    supervisor_id: SUPERVISOR,
    proposal_version: 1,
    academic_programs: academicProgramme(PROGRAMME, TENANT, ORG),
    student_program_enrollments: {
      student_id: 'student-1',
      program_id: PROGRAMME,
      programs: { organization_id: ORG },
    },
  };

  const rule = {
    id: 'rule-2',
    tenant_id: TENANT,
    organization_id: ORG,
    programme_id: PROGRAMME,
    version: 2,
    frequency_days: 14,
    minimum_audience: ['supervisor_assigned'],
  };

  const mockTx = {
    research_progress_rules: { findFirst: jest.fn(), create: jest.fn() },
    research_progress_records: { create: jest.fn() },
    ...auditFactsFake(),
    audit_logs: { create: jest.fn() },
  };

  const mockPrisma = {
    research_projects: { findFirst: jest.fn() },
    staff: { findFirst: jest.fn() },
    programs: { findFirst: jest.fn() },
    research_progress_rules: { findFirst: jest.fn() },
    research_progress_records: { findFirst: jest.fn() },
    ...auditFactsFake(),
    audit_logs: { create: jest.fn() },
    $transaction: jest.fn(),
  };

  const checkInDto: CreateProgressCheckInDto = {
    intent_id: INTENT,
    summary: 'Literature review on track; ethics application drafted',
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UniversityResearchProgressService,
        UniversityResearchProgressRuleService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();
    service = module.get(UniversityResearchProgressService);
    ruleService = module.get(UniversityResearchProgressRuleService);
    mockPrisma.research_projects.findFirst.mockResolvedValue(project);
    mockPrisma.staff.findFirst.mockResolvedValue({ id: SUPERVISOR });
    mockPrisma.programs.findFirst.mockResolvedValue({
      id: PROGRAMME,
      organization_id: ORG,
    });
    mockPrisma.research_progress_rules.findFirst.mockResolvedValue(rule);
    mockPrisma.research_progress_records.findFirst.mockResolvedValue(null);
    mockPrisma.$transaction.mockImplementation(
      async (fn: (tx: unknown) => unknown) => fn(mockTx),
    );
    mockTx.research_progress_records.create.mockImplementation(
      async ({ data }: { data: Record<string, unknown> }) => ({
        id: 'rec-1',
        ...data,
      }),
    );
    mockTx.research_progress_rules.findFirst.mockResolvedValue({ version: 2 });
    mockTx.research_progress_rules.create.mockImplementation(
      async ({ data }: { data: Record<string, unknown> }) => ({
        id: 'rule-3',
        ...data,
      }),
    );
  });

  afterEach(() => jest.clearAllMocks());

  it('FR-008 refuses a check-in when the programme has no rule (RESEARCH.RULE.NOT_CONFIGURED, nothing written)', async () => {
    mockPrisma.research_progress_rules.findFirst.mockResolvedValue(null);
    const error = await service
      .createCheckIn(CONTEXT, PROJECT, checkInDto)
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(DomainException);
    expect((error as DomainException).code).toBe(
      ErrorCode.RESEARCH_RULE_NOT_CONFIGURED,
    );
    expect(mockTx.research_progress_records.create).not.toHaveBeenCalled();
  });

  it('FR-008 records a check-in with the programme frequency, next due date and the rule minimum audience', async () => {
    const before = Date.now();
    await service.createCheckIn(CONTEXT, PROJECT, checkInDto);
    const data = mockTx.research_progress_records.create.mock.calls[0][0].data;
    expect(data.frequency_days).toBe(14);
    expect(data.rule_version).toBe(2);
    expect(data.audience).toEqual(['supervisor_assigned']);
    const due = (data.next_due_at as Date).getTime();
    expect(due).toBeGreaterThanOrEqual(before + 14 * DAY_MS);
    expect(due).toBeLessThanOrEqual(Date.now() + 14 * DAY_MS);
  });

  it('FR-008 refuses a check-in from a staff member who is not the assigned supervisor', async () => {
    mockPrisma.staff.findFirst.mockResolvedValue({ id: 'staff-other' });
    await expect(
      service.createCheckIn(CONTEXT, PROJECT, checkInDto),
    ).rejects.toMatchObject({ code: ErrorCode.RESEARCH_AUTHORITY_MISSING });
    expect(mockTx.research_progress_records.create).not.toHaveBeenCalled();
  });

  it('FR-008 loads the project and the programme rule inside the tenant and the caller school', async () => {
    await service.createCheckIn(CONTEXT, PROJECT, checkInDto);
    const projectWhere =
      mockPrisma.research_projects.findFirst.mock.calls[0][0].where;
    expect(projectWhere.tenant_id).toBe(TENANT);
    expect(JSON.stringify(projectWhere)).toContain(ORG);
    const ruleWhere =
      mockPrisma.research_progress_rules.findFirst.mock.calls[0][0].where;
    expect(ruleWhere).toMatchObject({
      tenant_id: TENANT,
      organization_id: ORG,
      programme_id: PROGRAMME,
    });
  });

  it('FR-008 creates the next rule version for a programme and never a default frequency', async () => {
    const dto: CreateProgressRuleDto = {
      intent_id: '44444444-4444-4444-8444-444444444444',
      programme_id: PROGRAMME,
      frequency_days: 30,
      minimum_audience: ['supervisor_assigned'],
    };
    // No earlier rule carries this intent (the intent lookup returns nothing).
    mockPrisma.research_progress_rules.findFirst.mockResolvedValueOnce(null);
    await ruleService.createRule(CONTEXT, dto);
    const data = mockTx.research_progress_rules.create.mock.calls[0][0].data;
    expect(data.version).toBe(3);
    expect(data.frequency_days).toBe(30);
  });

  it('FR-008 refuses a rule for a programme outside the caller school (404, scoped lookup)', async () => {
    mockPrisma.programs.findFirst.mockResolvedValue(null);
    await expect(
      ruleService.createRule(CONTEXT, {
        intent_id: '44444444-4444-4444-8444-444444444445',
        programme_id: PROGRAMME,
        frequency_days: 30,
        minimum_audience: ['supervisor_assigned'],
      }),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(
      JSON.stringify(mockPrisma.programs.findFirst.mock.calls[0][0].where),
    ).toContain(ORG);
  });

  it('FR-008 replay of the same intent returns the committed record without a second write', async () => {
    mockPrisma.research_progress_records.findFirst.mockResolvedValue({
      id: 'rec-1',
      intent_digest: progressDigest(PROJECT, checkInDto.summary),
    });
    const replay = await service.createCheckIn(CONTEXT, PROJECT, checkInDto);
    expect(replay).toMatchObject({ id: 'rec-1' });
    expect(mockTx.research_progress_records.create).not.toHaveBeenCalled();
  });

  it('FR-008 the same intent with a different summary is an intent conflict', async () => {
    mockPrisma.research_progress_records.findFirst.mockResolvedValue({
      id: 'rec-1',
      intent_digest: 'a-different-digest',
    });
    await expect(
      service.createCheckIn(CONTEXT, PROJECT, checkInDto),
    ).rejects.toMatchObject({ code: ErrorCode.RESEARCH_INTENT_CONFLICT });
  });

  it('FR-008 rejects a rule without a positive whole-day frequency at the DTO (no zero or missing default)', () => {
    const bad = plainToInstance(CreateProgressRuleDto, {
      intent_id: '44444444-4444-4444-8444-444444444446',
      programme_id: PROGRAMME,
      frequency_days: 0,
      minimum_audience: ['supervisor_assigned'],
    });
    expect(validateSync(bad).length).toBeGreaterThan(0);
    const missing = plainToInstance(CreateProgressRuleDto, {
      intent_id: '44444444-4444-4444-8444-444444444447',
      programme_id: PROGRAMME,
      minimum_audience: ['supervisor_assigned'],
    });
    expect(validateSync(missing).length).toBeGreaterThan(0);
  });
});
