import { governedResearchFixture } from './university-governance-readers.spec-helper';
import 'reflect-metadata';
import { Test, TestingModule } from '@nestjs/testing';
import { PrismaService } from '../prisma/prisma.service';
import { universityTestContext } from './university-test-context.spec-helper';
import { UniversityResearchAccessService } from './university-research-access.service';
import { RESEARCH_RELATIONSHIP_KINDS } from './research-access.helper';
import { ResearchAccessResultDto } from './dto/university-research-access.dto';

/**
 * FR-022 - the relationship kinds a research read can return form one closed
 * vocabulary, shared by the service verdict and the published response contract.
 */
describe('research-access.helper:RESEARCH_RELATIONSHIP_KINDS', () => {
  let service: UniversityResearchAccessService;

  const TENANT = 'tenant-1';
  const USER = 'user-1';
  const ORG = 'org-a';
  const PROJECT = 'proj-1';
  const SUPERVISOR = 'staff-sup';
  const CONTEXT = universityTestContext(TENANT, USER, 'hod', ORG);

  const project = {
    id: PROJECT,
    supervisor_id: SUPERVISOR,
    proposal_version: 2,
    student_program_enrollments: {
      student_id: 'student-1',
      program_id: 'prog-1',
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

  it('returns a relationship kind that belongs to the closed vocabulary', async () => {
    const view = await service.readProject(CONTEXT, PROJECT, 'supervision');
    expect(RESEARCH_RELATIONSHIP_KINDS).toContain(view.relationship);
    expect(view.relationship).toBe('supervisor_assigned');
  });

  it('publishes the same closed vocabulary as the relationship enum in the response contract', () => {
    const relationship = Reflect.getMetadata(
      'swagger/apiModelProperties',
      ResearchAccessResultDto.prototype,
      'relationship',
    ) as { enum?: readonly string[] } | undefined;
    expect(relationship?.enum).toEqual([...RESEARCH_RELATIONSHIP_KINDS]);
  });
});
