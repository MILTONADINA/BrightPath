import { governedResearchFixture } from './university-governance-readers.spec-helper';
import 'reflect-metadata';
import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { universityTestContext } from './university-test-context.spec-helper';
import { UniversityResearchAccessService } from './university-research-access.service';

/**
 * FR-022 - relationship-based research reads through UniversityResearchAccessService.
 * Role rank never grants access; each purpose needs a live relationship in scope.
 */
describe('FR-022 relationship-based research access (UniversityResearchAccessService)', () => {
  let service: UniversityResearchAccessService;

  const TENANT = 'tenant-1';
  const USER = 'user-1';
  const ORG = 'org-a';
  const PROGRAMME = 'prog-1';
  const PROJECT = 'proj-1';
  const SUPERVISOR = 'staff-sup';
  const CONTEXT = universityTestContext(TENANT, USER, 'hod', ORG);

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

  const mockPrisma = {
    research_projects: { findFirst: jest.fn() },
    staff: { findFirst: jest.fn() },
    ...governedResearchFixture(),
    research_panel_members: { findFirst: jest.fn() },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UniversityResearchAccessService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();
    service = module.get(UniversityResearchAccessService);
    mockPrisma.research_projects.findFirst.mockResolvedValue(project);
    mockPrisma.staff.findFirst.mockResolvedValue({ id: SUPERVISOR });
    mockPrisma.research_panel_members.findFirst.mockResolvedValue(null);
  });

  afterEach(() => jest.clearAllMocks());

  it('FR-022 lets the assigned supervisor read the project for supervision', async () => {
    const view = await service.readProject(CONTEXT, PROJECT, 'supervision');
    expect(view).toEqual({
      id: PROJECT,
      proposal_version: 2,
      purpose: 'supervision',
      relationship: 'supervisor_assigned',
    });
  });

  it('FR-022 denies a staff member with no relationship, even with a senior role (AUTHORITY_MISSING)', async () => {
    mockPrisma.staff.findFirst.mockResolvedValue({ id: 'staff-other' });
    const error = await service
      .readProject(CONTEXT, PROJECT, 'supervision')
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(DomainException);
    expect((error as DomainException).code).toBe(
      ErrorCode.RESEARCH_AUTHORITY_MISSING,
    );
  });

  it('FR-022 gives a live panel member proposal_review only, not supervision', async () => {
    mockPrisma.staff.findFirst.mockResolvedValue({ id: 'staff-panel' });
    mockPrisma.research_panel_members.findFirst.mockResolvedValue({
      id: 'panel-1',
    });
    const view = await service.readProject(CONTEXT, PROJECT, 'proposal_review');
    expect(view).toEqual(
      expect.objectContaining({ relationship: 'panel_under_review' }),
    );
    const denied = await service
      .readProject(CONTEXT, PROJECT, 'supervision')
      .catch((e: unknown) => e);
    expect((denied as DomainException).code).toBe(
      ErrorCode.RESEARCH_AUTHORITY_MISSING,
    );
  });

  it('FR-022 never grants participant data or examination from a supervisor relationship', async () => {
    for (const purpose of ['participant_data', 'examination'] as const) {
      const error = await service
        .readProject(CONTEXT, PROJECT, purpose)
        .catch((e: unknown) => e);
      expect((error as DomainException).code).toBe(
        ErrorCode.RESEARCH_AUTHORITY_MISSING,
      );
    }
  });

  it('FR-022 answers NOT_FOUND for a project outside the tenant or school, never a 403', async () => {
    mockPrisma.research_projects.findFirst.mockResolvedValue(null);
    const error = await service
      .readProject(CONTEXT, PROJECT, 'supervision')
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(NotFoundException);
    expect(mockPrisma.research_projects.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ tenant_id: TENANT, id: PROJECT }),
      }),
    );
  });
});
