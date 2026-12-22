import { governedResearchFixture } from './university-governance-readers.spec-helper';
import { auditFactsFake } from '../audit/integrity/testing/audit-facts.spec-helper';
import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { UniversityResearchSupervisionReadService } from './university-research-supervision-read.service';
import { UniversityResearchCapabilityService } from './university-research-capability.service';
import { PrismaService } from '../prisma/prisma.service';
import { ErrorCode } from '../common/errors/error-codes';
import { universityTestContext } from './university-test-context.spec-helper';
import {
  UniversityResearchSupervisionAssignedQueryDto,
  UniversityResearchSupervisionCapacityQueryDto,
} from './dto/university-research-supervision-read.dto';
import { capacityState } from './university-research-supervision-read.helper';

/**
 * FR-018 / FR-022 / US-77.2 - the supervision read routes through
 * UniversityResearchSupervisionReadService. FR-018: the gauge reports the
 * current versioned rule, never a default, and never ignores a declared
 * conflict. FR-022: every query carries tenant and leaf school predicates, and
 * only a supervision relationship or the assign capability opens a read; role
 * rank opens nothing.
 */
const TENANT = 'tenant-1';
const USER = 'user-1';
const ORG = 'org-a';
const PROJECT = '11111111-1111-4111-8111-111111111111';
const CALLER_STAFF = '22222222-2222-4222-8222-222222222222';
const OTHER_STAFF = '33333333-3333-4333-8333-333333333333';
const STUDENT = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const PROGRAMME = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const RULE_ID = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const CONTEXT = universityTestContext(TENANT, USER, 'admin', ORG);

const project = {
  id: PROJECT,
  supervisor_id: 'staff-legacy',
  proposal_version: 2,
  student_program_enrollments: {
    student_id: STUDENT,
    program_id: PROGRAMME,
    programs: { organization_id: ORG },
  },
};

const rule = {
  id: RULE_ID,
  version: 4,
  capacity: 3,
  valid_from: new Date('2026-01-01T00:00:00Z'),
  valid_to: null,
};

describe('FR-018 / FR-022 / US-77.2 supervision read (UniversityResearchSupervisionReadService)', () => {
  let service: UniversityResearchSupervisionReadService;

  const mockPrisma = {
    research_projects: { findFirst: jest.fn(), findMany: jest.fn() },
    ...governedResearchFixture(),
    research_capability_grants: { findMany: jest.fn() },
    staff: { findFirst: jest.fn(), findMany: jest.fn() },
    supervision_rules: { findFirst: jest.fn() },
    supervisor_assignments: {
      findFirst: jest.fn(),
      findMany: jest.fn(),
      count: jest.fn(),
    },
    supervisor_conflict_declarations: { findFirst: jest.fn() },
    ...auditFactsFake(),
    audit_logs: { create: jest.fn() },
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UniversityResearchSupervisionReadService,
        UniversityResearchCapabilityService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();
    service = module.get(UniversityResearchSupervisionReadService);
    mockPrisma.research_projects.findFirst.mockResolvedValue(project);
    mockPrisma.research_capability_grants.findMany.mockResolvedValue([]);
    mockPrisma.staff.findFirst.mockImplementation(
      async ({ where }: { where: Record<string, unknown> }) =>
        where.user_id === USER
          ? { id: CALLER_STAFF }
          : { id: where.id as string },
    );
    mockPrisma.supervisor_assignments.findFirst.mockResolvedValue({
      id: 'assignment-1',
    });
    mockPrisma.supervision_rules.findFirst.mockResolvedValue(rule);
    mockPrisma.supervisor_assignments.count.mockResolvedValue(1);
    mockPrisma.supervisor_conflict_declarations.findFirst.mockResolvedValue(
      null,
    );
  });

  describe('FR-018 capacity gauge', () => {
    it('returns the current rule version, active count and remaining capacity for the own gauge', async () => {
      const view = await service.capacity(CONTEXT, PROJECT, {});
      expect(view).toMatchObject({
        project_id: PROJECT,
        supervisor_id: CALLER_STAFF,
        state: 'WITHIN_CAPACITY',
        rule: { id: RULE_ID, version: 4, capacity: 3 },
        active_count: 1,
        remaining: 2,
        conflicts: { declared_with_student: false },
      });
      expect(mockPrisma.supervision_rules.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            tenant_id: TENANT,
            organization_id: ORG,
            programme_id: PROGRAMME,
            id: 'publication-1',
          }),
        }),
      );
    });

    it('reports RULE_MISSING when the rule has no publication in force', async () => {
      mockPrisma.research_policy_events.findFirst.mockResolvedValueOnce(null);
      const view = await service.capacity(CONTEXT, PROJECT, {});
      expect(view.state).toBe('RULE_MISSING');
      expect(mockPrisma.supervision_rules.findFirst).not.toHaveBeenCalled();
    });

    it('reports RULE_MISSING with no capacity number when no current rule exists (no default)', async () => {
      mockPrisma.supervision_rules.findFirst.mockResolvedValue(null);
      const view = await service.capacity(CONTEXT, PROJECT, {});
      expect(view.state).toBe('RULE_MISSING');
      expect(view.rule).toBeNull();
      expect(view.remaining).toBeNull();
    });

    it('reports CAPACITY_UNDECIDED when the rule has no decided capacity', async () => {
      mockPrisma.supervision_rules.findFirst.mockResolvedValue({
        ...rule,
        capacity: null,
      });
      const view = await service.capacity(CONTEXT, PROJECT, {});
      expect(view.state).toBe('CAPACITY_UNDECIDED');
      expect(view.remaining).toBeNull();
    });

    it('reports AT_CAPACITY when the active load reaches the versioned capacity', async () => {
      mockPrisma.supervisor_assignments.count.mockResolvedValue(3);
      const view = await service.capacity(CONTEXT, PROJECT, {});
      expect(view.state).toBe('AT_CAPACITY');
      expect(view.remaining).toBe(0);
    });

    it('never ignores a declared conflict and discloses only a flag', async () => {
      mockPrisma.supervisor_conflict_declarations.findFirst.mockResolvedValue({
        id: 'conflict-1',
      });
      const view = await service.capacity(CONTEXT, PROJECT, {});
      expect(view.conflicts).toEqual({ declared_with_student: true });
      expect(JSON.stringify(view)).not.toContain('person_id');
      expect(
        mockPrisma.supervisor_conflict_declarations.findFirst,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            tenant_id: TENANT,
            organization_id: ORG,
            staff_id: CALLER_STAFF,
            person_id: STUDENT,
          },
        }),
      );
    });

    it('pure state helper never substitutes a default capacity', () => {
      expect(capacityState(null, 0)).toEqual({
        state: 'RULE_MISSING',
        remaining: null,
      });
      expect(capacityState({ capacity: 0 }, 0)).toEqual({
        state: 'AT_CAPACITY',
        remaining: 0,
      });
    });
  });

  describe('FR-022 relationship and scope', () => {
    it('denies another supervisor gauge without the assign capability, whatever the role', async () => {
      await expect(
        service.capacity(CONTEXT, PROJECT, { supervisor_id: OTHER_STAFF }),
      ).rejects.toMatchObject({
        code: ErrorCode.RESEARCH_AUTHORITY_MISSING,
        details: { missingCapability: 'research.supervisor.assign' },
      });
      expect(mockPrisma.supervision_rules.findFirst).not.toHaveBeenCalled();
    });

    it('denies the own gauge when the caller does not supervise the project', async () => {
      mockPrisma.supervisor_assignments.findFirst.mockResolvedValue(null);
      await expect(
        service.capacity(CONTEXT, PROJECT, {}),
      ).rejects.toMatchObject({ code: ErrorCode.RESEARCH_AUTHORITY_MISSING });
    });

    it('admits a chair gauge only through a current assign grant in the school', async () => {
      mockPrisma.research_capability_grants.findMany.mockResolvedValue([
        {
          id: 'capability-fixture',
          organization_id: ORG,
          valid_from: new Date('2020-01-01T00:00:00Z'),
          valid_to: null,
          revoked_at: null,
        },
      ]);
      const view = await service.capacity(CONTEXT, PROJECT, {
        supervisor_id: OTHER_STAFF,
      });
      expect(view.supervisor_id).toBe(OTHER_STAFF);
      expect(
        mockPrisma.research_capability_grants.findMany,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            tenant_id: TENANT,
            organization_id: ORG,
          }),
        }),
      );
    });

    it('answers 404 for a project outside the caller school', async () => {
      mockPrisma.research_projects.findFirst.mockResolvedValue(null);
      await expect(
        service.capacity(CONTEXT, PROJECT, {}),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('lists only projects with an effective assignment of the caller staff, tenant and school scoped, keyset paged', async () => {
      mockPrisma.staff.findMany.mockResolvedValue([
        { id: CALLER_STAFF, organization_id: ORG },
      ]);
      mockPrisma.supervisor_assignments.findMany.mockResolvedValue([
        { project_id: PROJECT, role: 'supervisor' },
        {
          project_id: 'ffffffff-ffff-4fff-8fff-ffffffffffff',
          role: 'co_supervisor',
        },
      ]);
      mockPrisma.research_projects.findMany.mockResolvedValue([
        {
          id: PROJECT,
          title: 'Soil study',
          status: 'proposal',
          proposal_version: 2,
          proposal_date: null,
          submission_date: null,
          student_program_enrollments: { program_id: PROGRAMME },
        },
      ]);
      const page = await service.assigned(CONTEXT, { limit: 1 });
      expect(page.items).toHaveLength(1);
      expect(page.items[0]).toMatchObject({
        id: PROJECT,
        relationship_role: 'supervisor',
        programme_id: PROGRAMME,
      });
      expect(page.next_cursor).toBe(PROJECT);
      expect(mockPrisma.supervisor_assignments.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            tenant_id: TENANT,
            organization_id: { in: [ORG] },
            supervisor_id: { in: [CALLER_STAFF] },
          }),
          take: 2,
        }),
      );
      expect(mockPrisma.research_projects.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ tenant_id: TENANT }),
        }),
      );
    });

    it('returns an empty page for a caller with no staff row (role rank grants nothing)', async () => {
      mockPrisma.staff.findMany.mockResolvedValue([]);
      const page = await service.assigned(CONTEXT, {});
      expect(page).toEqual({ items: [], limit: 25, next_cursor: null });
      expect(mockPrisma.supervisor_assignments.findMany).not.toHaveBeenCalled();
    });

    it('validates the page size (max 100) and the cursor and supervisor ids', async () => {
      const tooBig = plainToInstance(
        UniversityResearchSupervisionAssignedQueryDto,
        { limit: '101' },
      );
      expect(await validate(tooBig)).not.toHaveLength(0);
      const badCursor = plainToInstance(
        UniversityResearchSupervisionAssignedQueryDto,
        { cursor: 'nope' },
      );
      expect(await validate(badCursor)).not.toHaveLength(0);
      const badSupervisor = plainToInstance(
        UniversityResearchSupervisionCapacityQueryDto,
        { supervisor_id: 'nope' },
      );
      expect(await validate(badSupervisor)).not.toHaveLength(0);
    });
  });
});
