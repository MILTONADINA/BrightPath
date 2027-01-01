import { academicProgramme } from './academic-programme.spec-helper';
import { auditFactsFake } from '../audit/integrity/testing/audit-facts.spec-helper';
import 'reflect-metadata';
import { Test, TestingModule } from '@nestjs/testing';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { universityTestContext } from './university-test-context.spec-helper';
import { UniversityResearchReminderService } from './university-research-reminders.service';
import { UniversityResearchReminderRuleService } from './university-research-reminder-rule.service';
import {
  RESEARCH_REMINDER_PROVIDER,
  type ResearchReminderProvider,
} from './research-reminder-provider';
import type { CreateReminderDto } from './dto/university-research-reminders.dto';

/**
 * FR-019 / US-77.11 - due-work reminders through UniversityResearchReminderService
 * (the real dispatch path, with a provider port and in-transaction writes).
 */
describe('FR-019 reminder dispatch (UniversityResearchReminderService)', () => {
  let service: UniversityResearchReminderService;
  let ruleService: UniversityResearchReminderRuleService;
  let provider: { send: jest.Mock };

  const TENANT = 'tenant-1';
  const USER = 'user-1';
  const ORG = 'org-a';
  const PROGRAMME = 'prog-1';
  const PROJECT = 'proj-1';
  const SUPERVISOR = 'staff-sup';
  const RECIPIENT = '44444444-4444-4444-8444-444444444444';
  const INTENT = '55555555-5555-4555-8555-555555555555';
  const CONTEXT = universityTestContext(TENANT, USER, 'hod', ORG);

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
    id: 'rule-thesis-1',
    tenant_id: TENANT,
    organization_id: ORG,
    programme_id: PROGRAMME,
    due_work: 'thesis_submission',
    version: 3,
    lead_days: 14,
  };

  const consentActive = {
    recipient_user_id: RECIPIENT,
    purpose: 'reminder',
    active: true,
  };

  const mockTx = {
    research_reminders: { create: jest.fn(), update: jest.fn() },
    research_reminder_rules: { findFirst: jest.fn(), create: jest.fn() },
    research_reminder_consents: { create: jest.fn() },
    research_progress_records: { create: jest.fn() },
    ...auditFactsFake(),
    audit_logs: { create: jest.fn() },
  };

  const mockPrisma = {
    research_projects: { findFirst: jest.fn() },
    staff: { findFirst: jest.fn() },
    programs: { findFirst: jest.fn() },
    research_reminder_rules: { findFirst: jest.fn() },
    research_reminder_consents: { findFirst: jest.fn() },
    research_reminders: { findFirst: jest.fn() },
    ...auditFactsFake(),
    audit_logs: { create: jest.fn() },
    $transaction: jest.fn(),
  };

  const dto: CreateReminderDto = {
    intent_id: INTENT,
    due_work: 'thesis_submission',
    recipient_user_id: RECIPIENT,
  };

  beforeEach(async () => {
    provider = { send: jest.fn().mockResolvedValue('delivered') };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UniversityResearchReminderService,
        UniversityResearchReminderRuleService,
        { provide: PrismaService, useValue: mockPrisma },
        {
          provide: RESEARCH_REMINDER_PROVIDER,
          useValue: provider as ResearchReminderProvider,
        },
      ],
    }).compile();
    service = module.get(UniversityResearchReminderService);
    ruleService = module.get(UniversityResearchReminderRuleService);

    mockPrisma.research_projects.findFirst.mockResolvedValue(project);
    mockPrisma.staff.findFirst.mockResolvedValue({ id: SUPERVISOR });
    mockPrisma.research_reminder_rules.findFirst.mockResolvedValue(rule);
    mockPrisma.research_reminder_consents.findFirst.mockResolvedValue(
      consentActive,
    );
    mockPrisma.research_reminders.findFirst.mockResolvedValue(null);
    mockPrisma.$transaction.mockImplementation(
      async (fn: (tx: unknown) => unknown) => fn(mockTx),
    );
    mockTx.research_reminders.create.mockImplementation(
      async ({ data }: { data: Record<string, unknown> }) => ({
        id: 'reminder-1',
        ...data,
      }),
    );
    mockTx.research_reminders.update.mockImplementation(
      async ({ data }: { data: Record<string, unknown> }) => ({
        id: 'reminder-1',
        ...data,
      }),
    );
    mockTx.research_reminder_rules.findFirst.mockResolvedValue({ version: 3 });
    mockTx.research_reminder_rules.create.mockImplementation(
      async ({ data }: { data: Record<string, unknown> }) => ({
        id: 'rule-new',
        ...data,
      }),
    );
  });

  afterEach(() => jest.clearAllMocks());

  it('FR-019 refuses a reminder when no approved due-work rule exists (RESEARCH.RULE.NOT_CONFIGURED, nothing written, no provider call)', async () => {
    mockPrisma.research_reminder_rules.findFirst.mockResolvedValue(null);
    const error = await service
      .dispatch(CONTEXT, PROJECT, dto)
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(DomainException);
    expect((error as DomainException).code).toBe(
      ErrorCode.RESEARCH_RULE_NOT_CONFIGURED,
    );
    expect(mockTx.research_reminders.create).not.toHaveBeenCalled();
    expect(provider.send).not.toHaveBeenCalled();
  });

  it('FR-019 denies dispatch once the recipient consent is withdrawn (RESEARCH.CONSENT.REQUIRED before effect)', async () => {
    mockPrisma.research_reminder_consents.findFirst.mockResolvedValue({
      ...consentActive,
      active: false,
    });
    const error = await service
      .dispatch(CONTEXT, PROJECT, dto)
      .catch((e: unknown) => e);
    expect((error as DomainException).code).toBe(
      ErrorCode.RESEARCH_CONSENT_REQUIRED,
    );
    expect(mockTx.research_reminders.create).not.toHaveBeenCalled();
    expect(provider.send).not.toHaveBeenCalled();
  });

  it('FR-019 denies dispatch for a consent recorded for another purpose (RESEARCH.PURPOSE.MISMATCH)', async () => {
    mockPrisma.research_reminder_consents.findFirst.mockResolvedValue({
      ...consentActive,
      purpose: 'other',
    });
    const error = await service
      .dispatch(CONTEXT, PROJECT, dto)
      .catch((e: unknown) => e);
    expect((error as DomainException).code).toBe(
      ErrorCode.RESEARCH_PURPOSE_MISMATCH,
    );
    expect(provider.send).not.toHaveBeenCalled();
  });

  it('FR-019 denies a recipient with no consent row at all (fail closed)', async () => {
    mockPrisma.research_reminder_consents.findFirst.mockResolvedValue(null);
    const error = await service
      .dispatch(CONTEXT, PROJECT, dto)
      .catch((e: unknown) => e);
    expect((error as DomainException).code).toBe(
      ErrorCode.RESEARCH_CONSENT_REQUIRED,
    );
    expect(provider.send).not.toHaveBeenCalled();
  });

  it('FR-019 refuses dispatch by a caller who is not the assigned supervisor (RESEARCH.AUTHORITY.MISSING)', async () => {
    mockPrisma.staff.findFirst.mockResolvedValue({ id: 'staff-other' });
    const error = await service
      .dispatch(CONTEXT, PROJECT, dto)
      .catch((e: unknown) => e);
    expect((error as DomainException).code).toBe(
      ErrorCode.RESEARCH_AUTHORITY_MISSING,
    );
    expect(mockTx.research_reminders.create).not.toHaveBeenCalled();
  });

  it('FR-019 dispatches under the exact approved rule version and records the delivery state', async () => {
    const result = await service.dispatch(CONTEXT, PROJECT, dto);
    expect(mockTx.research_reminders.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          rule_id: 'rule-thesis-1',
          rule_version: 3,
          recipient_user_id: RECIPIENT,
          delivery_state: 'queued',
          organization_id: ORG,
        }),
      }),
    );
    expect(provider.send).toHaveBeenCalledTimes(1);
    expect(result).toEqual(
      expect.objectContaining({ delivery_state: 'delivered' }),
    );
  });

  it('FR-019 refuses an intent replay that carries a different dispatch (RESEARCH.INTENT.CONFLICT)', async () => {
    mockPrisma.research_reminders.findFirst.mockResolvedValue({
      id: 'reminder-1',
      intent_digest: 'different',
      delivery_state: 'delivered',
    });
    const error = await service
      .dispatch(CONTEXT, PROJECT, dto)
      .catch((e: unknown) => e);
    expect((error as DomainException).code).toBe(
      ErrorCode.RESEARCH_INTENT_CONFLICT,
    );
    expect(provider.send).not.toHaveBeenCalled();
  });

  it('FR-019 records a new reminder rule as the next version, never an edit', async () => {
    mockPrisma.programs.findFirst.mockResolvedValue({
      id: PROGRAMME,
      organization_id: ORG,
    });
    mockPrisma.research_reminder_rules.findFirst.mockResolvedValue(null);
    const created = await ruleService.createRule(CONTEXT, {
      intent_id: INTENT,
      programme_id: PROGRAMME,
      due_work: 'thesis_submission',
      lead_days: 21,
    });
    expect(mockTx.research_reminder_rules.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ version: 4, lead_days: 21 }),
      }),
    );
    expect(created).toEqual(expect.objectContaining({ version: 4 }));
  });
});

describe('US-77.11 delivery failure is a delivery state only (UniversityResearchReminderService)', () => {
  let service: UniversityResearchReminderService;
  let provider: { send: jest.Mock };

  const TENANT = 'tenant-1';
  const USER = 'user-1';
  const ORG = 'org-a';
  const PROGRAMME = 'prog-1';
  const PROJECT = 'proj-1';
  const SUPERVISOR = 'staff-sup';
  const RECIPIENT = '44444444-4444-4444-8444-444444444444';
  const INTENT = '66666666-6666-4666-8666-666666666666';
  const CONTEXT = universityTestContext(TENANT, USER, 'hod', ORG);

  const mockTx = {
    research_reminders: { create: jest.fn(), update: jest.fn() },
    research_progress_records: { create: jest.fn() },
    research_progress_rules: { create: jest.fn() },
    ...auditFactsFake(),
    audit_logs: { create: jest.fn() },
  };

  const mockPrisma = {
    research_projects: { findFirst: jest.fn() },
    staff: { findFirst: jest.fn() },
    research_reminder_rules: { findFirst: jest.fn() },
    research_reminder_consents: { findFirst: jest.fn() },
    research_reminders: { findFirst: jest.fn() },
    $transaction: jest.fn(),
  };

  beforeEach(async () => {
    provider = { send: jest.fn() };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UniversityResearchReminderService,
        { provide: PrismaService, useValue: mockPrisma },
        {
          provide: RESEARCH_REMINDER_PROVIDER,
          useValue: provider as ResearchReminderProvider,
        },
      ],
    }).compile();
    service = module.get(UniversityResearchReminderService);

    mockPrisma.research_projects.findFirst.mockResolvedValue({
      id: PROJECT,
      supervisor_id: SUPERVISOR,
      proposal_version: 1,
      academic_programs: academicProgramme(PROGRAMME, TENANT, ORG),
      student_program_enrollments: {
        student_id: 'student-1',
        program_id: PROGRAMME,
        programs: { organization_id: ORG },
      },
    });
    mockPrisma.staff.findFirst.mockResolvedValue({ id: SUPERVISOR });
    mockPrisma.research_reminder_rules.findFirst.mockResolvedValue({
      id: 'rule-1',
      due_work: 'thesis_submission',
      version: 1,
      lead_days: 7,
    });
    mockPrisma.research_reminder_consents.findFirst.mockResolvedValue({
      recipient_user_id: RECIPIENT,
      purpose: 'reminder',
      active: true,
    });
    mockPrisma.research_reminders.findFirst.mockResolvedValue(null);
    mockPrisma.$transaction.mockImplementation(
      async (fn: (tx: unknown) => unknown) => fn(mockTx),
    );
    mockTx.research_reminders.create.mockImplementation(
      async ({ data }: { data: Record<string, unknown> }) => ({
        id: 'reminder-2',
        ...data,
      }),
    );
    mockTx.research_reminders.update.mockImplementation(
      async ({ data }: { data: Record<string, unknown> }) => ({
        id: 'reminder-2',
        ...data,
      }),
    );
  });

  afterEach(() => jest.clearAllMocks());

  const dto: CreateReminderDto = {
    intent_id: INTENT,
    due_work: 'thesis_submission',
    recipient_user_id: RECIPIENT,
  };

  it('US-77.11 a failed reminder delivery is recorded as delivery_failed and creates no academic or progress record', async () => {
    provider.send.mockResolvedValue('failed');
    const result = await service.dispatch(CONTEXT, PROJECT, dto);
    expect(result).toEqual(
      expect.objectContaining({ delivery_state: 'delivery_failed' }),
    );
    expect(mockTx.research_progress_records.create).not.toHaveBeenCalled();
    expect(mockTx.research_progress_rules.create).not.toHaveBeenCalled();
    // Only the reminder and its audit row are written.
    expect(mockTx.research_reminders.update).toHaveBeenCalledTimes(1);
    // INV-TENANCY-001: the delivery write carries tenant and school predicates.
    expect(mockTx.research_reminders.update.mock.calls[0][0].where).toEqual({
      id: 'reminder-2',
      tenant_id: TENANT,
      organization_id: ORG,
    });
    expect(mockTx.audit_logs.create).toHaveBeenCalledTimes(2);
  });

  it('FR-019 US-77.11 the delivery audit records an explicit null academic finding for a failed delivery', async () => {
    provider.send.mockResolvedValue('failed');
    await service.dispatch(CONTEXT, PROJECT, dto);
    const deliveryAudit = mockTx.audit_logs.create.mock.calls
      .map((call) => call[0].data)
      .find((data) => data.action === 'research.reminder.delivery_recorded');
    expect(deliveryAudit.changes).toEqual({
      delivery_state: 'delivery_failed',
      academic_finding: null,
    });
  });

  it('US-77.11 a provider exception is a delivery failure, not a request failure', async () => {
    provider.send.mockRejectedValue(new Error('provider outage'));
    const result = await service.dispatch(CONTEXT, PROJECT, dto);
    expect(result).toEqual(
      expect.objectContaining({ delivery_state: 'delivery_failed' }),
    );
    expect(mockTx.research_progress_records.create).not.toHaveBeenCalled();
  });
});
