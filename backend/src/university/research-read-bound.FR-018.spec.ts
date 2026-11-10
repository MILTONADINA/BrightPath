import { PayloadTooLargeException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { PrismaService } from '../prisma/prisma.service';
import { UniversityResearchCapabilityService } from './university-research-capability.service';
import { UniversityResearchDraftsService } from './university-research-drafts.service';
import { UniversityResearchProposalVersionService } from './university-research-proposal-version.service';
import { RESEARCH_CAPABILITY } from './research-capability.helper';
import { supervisionVerdict } from './research-supervisor-facts.helper';
import { RESEARCH_FACT_READ_BOUND } from './research-read-bound.helper';
import { universityTestContext } from './university-test-context.spec-helper';
import type { AssignSupervisorDto } from './dto/university-research-supervisor.dto';
import type { CreateResearchDraftDto } from './dto/university-research-drafts.dto';

/**
 * feature-77 (FR-001, FR-003, FR-007, FR-009, FR-018) sets no row count for the
 * per-project and per-staff fact reads, so each read asks for one row past
 * RESEARCH_FACT_READ_BOUND (the platform page ceiling) and refuses a larger
 * set. A set at the bound is still served.
 */
const TENANT = 'tenant-1';
const ORG = 'org-a';
const PROJECT = 'proj-1';
const OVER = Array.from({ length: RESEARCH_FACT_READ_BOUND + 1 }, (_, i) => ({
  id: `row-${i}`,
}));
const AT_BOUND = OVER.slice(0, RESEARCH_FACT_READ_BOUND);
const CONTEXT = universityTestContext(TENANT, 'user-sup', 'lecturer', ORG);

describe('FR-018 research fact reads are bounded and refuse overflow', () => {
  const project = {
    id: PROJECT,
    supervisor_id: 'staff-sup',
    proposal_version: 1,
    student_program_enrollments: {
      student_id: 'student-1',
      program_id: 'prog-1',
      programs: { organization_id: ORG },
    },
  };
  const mockTx = {
    research_ethics_approvals: { findMany: jest.fn() },
    audit_logs: { create: jest.fn() },
  };
  const mockPrisma = {
    research_capability_grants: { findMany: jest.fn() },
    research_projects: { findFirst: jest.fn() },
    staff: { findFirst: jest.fn() },
    research_draft_objects: { findFirst: jest.fn() },
    research_proposal_versions: { findMany: jest.fn() },
    $transaction: jest.fn(),
  };

  let capability: UniversityResearchCapabilityService;
  let drafts: UniversityResearchDraftsService;
  let proposals: UniversityResearchProposalVersionService;

  beforeEach(async () => {
    const module = await Test.createTestingModule({
      providers: [
        UniversityResearchCapabilityService,
        UniversityResearchDraftsService,
        UniversityResearchProposalVersionService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();
    capability = module.get(UniversityResearchCapabilityService);
    drafts = module.get(UniversityResearchDraftsService);
    proposals = module.get(UniversityResearchProposalVersionService);
    mockPrisma.research_projects.findFirst.mockResolvedValue(project);
    mockPrisma.staff.findFirst.mockResolvedValue({ id: 'staff-sup' });
    mockPrisma.research_draft_objects.findFirst.mockResolvedValue(null);
    mockPrisma.$transaction.mockImplementation(
      async (fn: (tx: unknown) => unknown) => fn(mockTx),
    );
  });

  afterEach(() => jest.resetAllMocks());

  it('refuses a capability check whose grant set passes the bound', async () => {
    mockPrisma.research_capability_grants.findMany.mockResolvedValue(OVER);
    await expect(
      capability.holdsCapability(
        CONTEXT,
        RESEARCH_CAPABILITY.SUPERVISOR_ASSIGN,
        ORG,
      ),
    ).rejects.toBeInstanceOf(PayloadTooLargeException);
    expect(mockPrisma.research_capability_grants.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ take: RESEARCH_FACT_READ_BOUND + 1 }),
    );
  });

  it('serves a capability check whose grant set is exactly the bound', async () => {
    mockPrisma.research_capability_grants.findMany.mockResolvedValue(AT_BOUND);
    await expect(
      capability.holdsCapability(
        CONTEXT,
        RESEARCH_CAPABILITY.SUPERVISOR_ASSIGN,
        ORG,
      ),
    ).resolves.toBe(false);
  });

  it('refuses a draft write whose ethics-approval set passes the bound', async () => {
    mockTx.research_ethics_approvals.findMany.mockResolvedValue(OVER);
    const dto: CreateResearchDraftDto = {
      intent_id: '66666666-6666-4666-8666-666666666666',
      base_version: null,
      content_digest: 'a'.repeat(64),
      object_ref: 'drafts/obj-1',
      classification: 'confidential',
      retention_days: 365,
      subjects: ['people'],
      site_ids: ['site-north'],
    };
    await expect(
      drafts.createDraft(CONTEXT, PROJECT, dto),
    ).rejects.toBeInstanceOf(PayloadTooLargeException);
    expect(mockTx.research_ethics_approvals.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ take: RESEARCH_FACT_READ_BOUND + 1 }),
    );
  });

  it('refuses a proposal version read whose version set passes the bound', async () => {
    mockPrisma.research_proposal_versions.findMany.mockResolvedValue(OVER);
    await expect(
      proposals.getVersion(CONTEXT, PROJECT, 1),
    ).rejects.toBeInstanceOf(PayloadTooLargeException);
    expect(mockPrisma.research_proposal_versions.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ take: RESEARCH_FACT_READ_BOUND + 1 }),
    );
  });
});

describe('FR-018 supervisor assignment facts are bounded and refuse overflow', () => {
  const tx = {
    supervision_rules: { findFirst: jest.fn() },
    staff_research_qualifications: { findMany: jest.fn() },
    supervisor_conflict_declarations: { findMany: jest.fn() },
    supervisor_assignments: { count: jest.fn() },
    research_proposal_versions: { findFirst: jest.fn() },
  };
  const scopedProject = {
    id: PROJECT,
    tenantId: TENANT,
    organizationId: ORG,
    studentId: 'student-1',
    supervisorId: 'staff-sup',
    proposalVersion: 1,
    programId: 'prog-1',
  };
  const dto: AssignSupervisorDto = {
    intent_id: '77777777-7777-4777-8777-777777777777',
    supervisor_id: 'staff-sup',
    role: 'supervisor',
    proposal_version: 1,
  };

  beforeEach(() => {
    tx.supervision_rules.findFirst.mockResolvedValue(null);
    tx.staff_research_qualifications.findMany.mockResolvedValue([]);
    tx.supervisor_conflict_declarations.findMany.mockResolvedValue([]);
    tx.supervisor_assignments.count.mockResolvedValue(0);
    tx.research_proposal_versions.findFirst.mockResolvedValue(null);
  });

  afterEach(() => jest.resetAllMocks());

  it('refuses a qualification set that passes the bound', async () => {
    tx.staff_research_qualifications.findMany.mockResolvedValue(OVER);
    await expect(
      supervisionVerdict(tx as never, TENANT, scopedProject, dto, Date.now()),
    ).rejects.toBeInstanceOf(PayloadTooLargeException);
    expect(tx.staff_research_qualifications.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ take: RESEARCH_FACT_READ_BOUND + 1 }),
    );
  });

  it('refuses a conflict-declaration set that passes the bound', async () => {
    tx.supervisor_conflict_declarations.findMany.mockResolvedValue(OVER);
    await expect(
      supervisionVerdict(tx as never, TENANT, scopedProject, dto, Date.now()),
    ).rejects.toBeInstanceOf(PayloadTooLargeException);
    expect(tx.supervisor_conflict_declarations.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ take: RESEARCH_FACT_READ_BOUND + 1 }),
    );
  });

  it('still decides when both sets are empty', async () => {
    await expect(
      supervisionVerdict(tx as never, TENANT, scopedProject, dto, Date.now()),
    ).resolves.toBeDefined();
  });
});
