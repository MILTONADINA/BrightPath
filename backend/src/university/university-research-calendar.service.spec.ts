import 'reflect-metadata';
import { Test, TestingModule } from '@nestjs/testing';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { UserRole } from '../auth/roles.decorator';
import { universityTestContext } from './university-test-context.spec-helper';
import { UniversityResearchCalendarService } from './university-research-calendar.service';
import { UniversityResearchTimePolicyService } from './university-research-time-policy.service';
import { schoolLocalDay } from './research-school-time.helper';

/**
 * FR-023 / US-77.7 - school-local intervals and deadlines through
 * UniversityResearchCalendarService (the real write and read paths).
 */
describe('FR-023 school-local calendar (UniversityResearchCalendarService)', () => {
  let service: UniversityResearchCalendarService;
  let policies: UniversityResearchTimePolicyService;

  const TENANT = 'tenant-1';
  const USER = 'user-1';
  const ORG = 'org-a';
  const PROGRAMME = 'prog-1';
  const PROJECT = 'proj-1';
  const SUPERVISOR = 'staff-sup';
  const INTENT = '77777777-7777-4777-8777-777777777777';
  const REGISTRAR_CONTEXT = universityTestContext(
    TENANT,
    USER,
    UserRole.REGISTRAR,
    ORG,
  );
  const SUPERVISOR_CONTEXT = universityTestContext(
    TENANT,
    USER,
    UserRole.HOD,
    ORG,
  );

  const project = {
    id: PROJECT,
    supervisor_id: SUPERVISOR,
    proposal_version: 1,
    student_program_enrollments: {
      student_id: 'student-1',
      program_id: PROGRAMME,
      programs: { organization_id: ORG },
    },
  };

  const policy = {
    id: 'policy-1',
    tenant_id: TENANT,
    organization_id: ORG,
    timezone: 'Africa/Nairobi',
    timezone_rule_version: 'tz-2026a',
  };

  const mockTx = {
    research_calendar_intervals: { create: jest.fn() },
    research_school_time_policies: { create: jest.fn() },
    audit_logs: { create: jest.fn() },
  };

  const mockPrisma = {
    research_projects: { findFirst: jest.fn() },
    staff: { findFirst: jest.fn() },
    research_panel_members: { findFirst: jest.fn() },
    organizations: { findFirst: jest.fn() },
    research_school_time_policies: { findFirst: jest.fn() },
    research_calendar_intervals: { findFirst: jest.fn() },
    $transaction: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UniversityResearchCalendarService,
        UniversityResearchTimePolicyService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();
    service = module.get(UniversityResearchCalendarService);
    policies = module.get(UniversityResearchTimePolicyService);

    mockPrisma.research_projects.findFirst.mockResolvedValue(project);
    mockPrisma.staff.findFirst.mockResolvedValue({ id: SUPERVISOR });
    mockPrisma.research_panel_members.findFirst.mockResolvedValue(null);
    mockPrisma.organizations.findFirst.mockResolvedValue({ id: ORG });
    mockPrisma.research_school_time_policies.findFirst.mockResolvedValue(
      policy,
    );
    mockPrisma.research_calendar_intervals.findFirst.mockResolvedValue(null);
    mockPrisma.$transaction.mockImplementation(
      async (fn: (tx: unknown) => unknown) => fn(mockTx),
    );
    mockTx.research_calendar_intervals.create.mockImplementation(
      async ({ data }: { data: Record<string, unknown> }) => ({
        id: 'interval-1',
        ...data,
      }),
    );
    mockTx.research_school_time_policies.create.mockImplementation(
      async ({ data }: { data: Record<string, unknown> }) => ({
        id: 'policy-2',
        ...data,
      }),
    );
  });

  afterEach(() => {
    jest.clearAllMocks();
    jest.restoreAllMocks();
  });

  const defence = {
    intent_id: INTENT,
    kind: 'defence' as const,
    // 22:30 UTC is already the next school-local day in Africa/Nairobi (UTC+3).
    starts_at: '2026-11-10T22:30:00Z',
    ends_at: '2026-11-10T23:30:00Z',
  };

  it('FR-023 refuses an interval when the school has no timezone policy (RESEARCH.RULE.NOT_CONFIGURED, nothing written)', async () => {
    mockPrisma.research_school_time_policies.findFirst.mockResolvedValue(null);
    const error = await service
      .recordInterval(REGISTRAR_CONTEXT, PROJECT, defence)
      .catch((e: unknown) => e);
    expect((error as DomainException).code).toBe(
      ErrorCode.RESEARCH_RULE_NOT_CONFIGURED,
    );
    expect(mockTx.research_calendar_intervals.create).not.toHaveBeenCalled();
  });

  it('FR-023 stores the interval with school-local days, not UTC days', async () => {
    await service.recordInterval(REGISTRAR_CONTEXT, PROJECT, defence);
    expect(mockTx.research_calendar_intervals.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          timezone: 'Africa/Nairobi',
          timezone_rule_version: 'tz-2026a',
          start_day: new Date('2026-11-11'),
          end_day: new Date('2026-11-11'),
        }),
      }),
    );
  });

  it('FR-023 refuses an instant without an explicit offset (RESEARCH.INTERVAL.INVALID, reason INSTANT_INVALID)', async () => {
    const error = await service
      .recordInterval(REGISTRAR_CONTEXT, PROJECT, {
        ...defence,
        starts_at: '2026-11-10T22:30:00',
      })
      .catch((e: unknown) => e);
    expect((error as DomainException).code).toBe(
      ErrorCode.RESEARCH_INTERVAL_INVALID,
    );
    expect(error).toEqual(
      expect.objectContaining({ details: { reason: 'INSTANT_INVALID' } }),
    );
    expect(mockTx.research_calendar_intervals.create).not.toHaveBeenCalled();
  });

  it('FR-023 defence scheduling needs registrar scope; a supervisor alone is refused', async () => {
    const error = await service
      .recordInterval(SUPERVISOR_CONTEXT, PROJECT, defence)
      .catch((e: unknown) => e);
    expect((error as DomainException).code).toBe(
      ErrorCode.RESEARCH_AUTHORITY_MISSING,
    );
    expect(mockTx.research_calendar_intervals.create).not.toHaveBeenCalled();
  });

  it('FR-023 refuses a school timezone policy with an unknown IANA zone (RESEARCH.INTERVAL.INVALID)', async () => {
    const error = await policies
      .recordPolicy(REGISTRAR_CONTEXT, {
        intent_id: INTENT,
        organization_id: ORG,
        timezone: 'Mars/Olympus',
        timezone_rule_version: 'tz-2026a',
      })
      .catch((e: unknown) => e);
    expect((error as DomainException).code).toBe(
      ErrorCode.RESEARCH_INTERVAL_INVALID,
    );
    expect(mockTx.research_school_time_policies.create).not.toHaveBeenCalled();
  });

  it('FR-023 a deadline is missed only after the school-local day ends', async () => {
    mockPrisma.research_calendar_intervals.findFirst.mockResolvedValue({
      id: 'deadline-1',
      end_day: new Date('2026-11-11'),
      timezone_rule_version: 'tz-2026a',
    });
    // 20:30 UTC on 11 Nov is 23:30 on 11 Nov in Nairobi: still the deadline day.
    jest.spyOn(Date, 'now').mockReturnValue(Date.parse('2026-11-11T20:30:00Z'));
    const onDay = await service.deadlineState(SUPERVISOR_CONTEXT, PROJECT);
    expect(onDay).toEqual(
      expect.objectContaining({
        state: 'on_deadline_day',
        deadline_day: '2026-11-11',
      }),
    );

    // 21:30 UTC is 00:30 on 12 Nov in Nairobi: the school-local day has ended.
    jest.spyOn(Date, 'now').mockReturnValue(Date.parse('2026-11-11T21:30:00Z'));
    const after = await service.deadlineState(SUPERVISOR_CONTEXT, PROJECT);
    expect(after).toEqual(expect.objectContaining({ state: 'after_deadline' }));
  });

  it('FR-023 flags an interval recorded under a superseded timezone-rule version for review, never moves it', async () => {
    mockPrisma.research_calendar_intervals.findFirst.mockResolvedValue({
      id: 'deadline-2',
      end_day: new Date('2026-11-11'),
      timezone_rule_version: 'tz-2025c',
    });
    jest.spyOn(Date, 'now').mockReturnValue(Date.parse('2026-11-01T06:00:00Z'));
    const view = await service.deadlineState(SUPERVISOR_CONTEXT, PROJECT);
    expect(view).toEqual(
      expect.objectContaining({
        rule_review_required: true,
        deadline_day: '2026-11-11',
        state: 'before_deadline',
      }),
    );
  });

  describe('research-school-time.helper:schoolLocalDay', () => {
    it('gives each end of an interval its own school-local day, on both sides of UTC midnight', async () => {
      // 20:00Z is 23:00 on 10 Nov in Nairobi; 22:00Z is 01:00 on 11 Nov there.
      // The UTC day is 10 Nov for both instants, so only the local day separates them.
      await service.recordInterval(REGISTRAR_CONTEXT, PROJECT, {
        ...defence,
        starts_at: '2026-11-10T20:00:00Z',
        ends_at: '2026-11-10T22:00:00Z',
      });
      expect(
        schoolLocalDay(Date.parse('2026-11-10T20:00:00Z'), 'Africa/Nairobi'),
      ).toBe('2026-11-10');
      expect(
        schoolLocalDay(Date.parse('2026-11-10T22:00:00Z'), 'Africa/Nairobi'),
      ).toBe('2026-11-11');
      expect(mockTx.research_calendar_intervals.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            start_day: new Date('2026-11-10'),
            end_day: new Date('2026-11-11'),
          }),
        }),
      );
    });

    it('returns null for an invalid zone rather than a UTC day', () => {
      expect(
        schoolLocalDay(Date.parse('2026-11-10T22:00:00Z'), 'Not/AZone'),
      ).toBeNull();
    });
  });
});
