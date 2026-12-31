import { auditFactsFake } from '../audit/integrity/testing/audit-facts.spec-helper';
import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { UniversityResearchProposalVersionService } from './university-research-proposal-version.service';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { universityTestContext } from './university-test-context.spec-helper';
import type { CreateProposalVersionDto } from './dto/university-research-proposal-version.dto';

/**
 * FR-003 / US-77.2 - immutable proposal versions, exercised through
 * UniversityResearchProposalVersionService (the real write and read path).
 */
describe('FR-003 immutable proposal versions (UniversityResearchProposalVersionService)', () => {
  let service: UniversityResearchProposalVersionService;

  const TENANT = 'tenant-1';
  const USER = 'user-1';
  const ORG = 'org-a';
  const PROJECT = 'proj-1';
  const STAFF = 'staff-panel';
  const INTENT = '33333333-3333-4333-8333-333333333333';
  const DIGEST_A = 'a'.repeat(64);
  const DIGEST_B = 'b'.repeat(64);
  const CONTEXT = universityTestContext(TENANT, USER, 'hod', ORG);

  const project = {
    id: PROJECT,
    supervisor_id: 'staff-sup',
    proposal_version: 1,
    student_program_enrollments: {
      student_id: 'student-1',
      programs: { organization_id: ORG },
    },
  };

  const row = (
    version: number,
    transition: string,
    digest: string,
    intentDigest = 'c'.repeat(64),
  ) => ({
    id: `pv-${version}`,
    tenant_id: TENANT,
    organization_id: ORG,
    project_id: PROJECT,
    version,
    content_digest: digest,
    transition,
    provenance: 'AUTHORED',
    actor_id: STAFF,
    recorded_at: new Date('2026-11-10T00:00:00Z'),
    intent_id: INTENT,
    intent_digest: intentDigest,
    created_at: new Date('2026-11-10T00:00:00Z'),
  });

  const mockTx = {
    research_proposal_versions: { findFirst: jest.fn(), create: jest.fn() },
    research_projects: { updateMany: jest.fn() },
    ...auditFactsFake(),
    audit_logs: { create: jest.fn() },
  };

  const mockPrisma = {
    research_projects: { findFirst: jest.fn() },
    staff: { findFirst: jest.fn() },
    research_panel_members: { findFirst: jest.fn() },
    research_proposal_versions: { findFirst: jest.fn(), findMany: jest.fn() },
    $transaction: jest.fn(),
  };

  const baseDto: CreateProposalVersionDto = {
    intent_id: INTENT,
    base_version: 0,
    content_digest: DIGEST_A,
    transition: 'submitted',
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UniversityResearchProposalVersionService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();
    service = module.get(UniversityResearchProposalVersionService);
    mockPrisma.research_projects.findFirst.mockResolvedValue(project);
    mockPrisma.staff.findFirst.mockResolvedValue({ id: STAFF });
    mockPrisma.research_panel_members.findFirst.mockResolvedValue({
      id: 'pm-1',
    });
    mockPrisma.research_proposal_versions.findFirst.mockResolvedValue(null);
    mockPrisma.research_proposal_versions.findMany.mockResolvedValue([]);
    mockPrisma.$transaction.mockImplementation(
      async (fn: (tx: unknown) => unknown) => fn(mockTx),
    );
    mockTx.research_proposal_versions.findFirst.mockResolvedValue(null);
    mockTx.research_projects.updateMany.mockResolvedValue({ count: 1 });
    mockTx.research_proposal_versions.create.mockImplementation(
      async ({ data }: { data: Record<string, unknown> }) =>
        row(
          data.version as number,
          data.transition as string,
          data.content_digest as string,
        ),
    );
  });

  afterEach(() => jest.clearAllMocks());

  it('FR-003 appends version 1 inside the real write, guards the project column and audits in the same transaction', async () => {
    const view = await service.appendVersion(CONTEXT, PROJECT, baseDto);
    expect(view).toMatchObject({ version: 1, transition: 'submitted' });
    expect(mockTx.research_projects.updateMany).toHaveBeenCalledWith({
      where: { id: PROJECT, tenant_id: TENANT, proposal_version: 1 },
      data: { proposal_version: 1 },
    });
    expect(mockTx.research_proposal_versions.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          tenant_id: TENANT,
          organization_id: ORG,
          project_id: PROJECT,
          version: 1,
          actor_id: STAFF,
          intent_id: INTENT,
        }),
      }),
    );
    expect(mockTx.audit_logs.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          action: 'research.proposal.version_appended',
        }),
      }),
    );
  });

  it('FR-003 appends a second version on top of the latest and never rewrites the earlier one', async () => {
    mockTx.research_proposal_versions.findFirst.mockResolvedValue(
      row(1, 'submitted', DIGEST_A),
    );
    mockPrisma.research_projects.findFirst.mockResolvedValue({
      ...project,
      proposal_version: 1,
    });
    const view = await service.appendVersion(CONTEXT, PROJECT, {
      ...baseDto,
      intent_id: '44444444-4444-4444-8444-444444444444',
      base_version: 1,
      content_digest: DIGEST_B,
      transition: 'revision_required',
    });
    expect(view).toMatchObject({ version: 2, transition: 'revision_required' });
    expect(mockTx.research_projects.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({ data: { proposal_version: 2 } }),
    );
    expect(mockTx.research_proposal_versions.create).toHaveBeenCalledTimes(1);
  });

  it('FR-003 refuses a stale base with RESEARCH.VERSION.CONFLICT instead of forking', async () => {
    mockTx.research_proposal_versions.findFirst.mockResolvedValue(
      row(1, 'submitted', DIGEST_A),
    );
    const error = await service
      .appendVersion(CONTEXT, PROJECT, { ...baseDto, base_version: 0 })
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(DomainException);
    expect((error as DomainException).code).toBe(
      ErrorCode.RESEARCH_VERSION_CONFLICT,
    );
    expect(mockTx.research_proposal_versions.create).not.toHaveBeenCalled();
  });

  it('FR-003 refuses a concurrent append when the project column moved since it was read', async () => {
    mockTx.research_projects.updateMany.mockResolvedValue({ count: 0 });
    await expect(
      service.appendVersion(CONTEXT, PROJECT, baseDto),
    ).rejects.toMatchObject({ code: ErrorCode.RESEARCH_VERSION_CONFLICT });
  });

  it('FR-003 replays a committed intent with the same payload and refuses a different payload under it', async () => {
    const { proposalDigest } =
      await import('./university-research-proposal-version.helper');
    mockPrisma.research_proposal_versions.findFirst.mockResolvedValueOnce(
      row(1, 'submitted', DIGEST_A, proposalDigest(PROJECT, baseDto)),
    );
    const replayed = await service.appendVersion(CONTEXT, PROJECT, baseDto);
    expect(replayed.version).toBe(1);
    expect(mockTx.research_proposal_versions.create).not.toHaveBeenCalled();

    mockPrisma.research_proposal_versions.findFirst.mockResolvedValueOnce(
      row(1, 'submitted', DIGEST_A, 'f'.repeat(64)),
    );
    await expect(
      service.appendVersion(CONTEXT, PROJECT, baseDto),
    ).rejects.toMatchObject({ code: ErrorCode.RESEARCH_INTENT_CONFLICT });
  });

  it('FR-003 denies an append by staff who are neither the supervisor nor a live panel member', async () => {
    mockPrisma.research_panel_members.findFirst.mockResolvedValue(null);
    mockPrisma.staff.findFirst.mockResolvedValue({ id: 'staff-other' });
    const error = await service
      .appendVersion(CONTEXT, PROJECT, baseDto)
      .catch((e: unknown) => e);
    expect((error as DomainException).code).toBe(
      ErrorCode.RESEARCH_AUTHORITY_MISSING,
    );
    expect(mockPrisma.$transaction).not.toHaveBeenCalled();
  });

  it('FR-003 lets the assigned supervisor append without a panel row', async () => {
    mockPrisma.research_panel_members.findFirst.mockResolvedValue(null);
    mockPrisma.staff.findFirst.mockResolvedValue({ id: 'staff-sup' });
    await expect(
      service.appendVersion(CONTEXT, PROJECT, baseDto),
    ).resolves.toMatchObject({ version: 1 });
  });

  it('FR-003 answers 404 for a project outside the caller school and writes nothing', async () => {
    mockPrisma.research_projects.findFirst.mockResolvedValue(null);
    await expect(
      service.appendVersion(CONTEXT, PROJECT, baseDto),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(mockPrisma.$transaction).not.toHaveBeenCalled();
  });

  it('FR-003 keeps a superseded version retrievable by its exact number', async () => {
    mockPrisma.research_proposal_versions.findMany.mockResolvedValue([
      row(1, 'submitted', DIGEST_A),
      row(2, 'superseded', DIGEST_B),
    ]);
    const view = await service.getVersion(CONTEXT, PROJECT, 1);
    expect(view).toMatchObject({
      version: 1,
      transition: 'submitted',
      content_digest: DIGEST_A,
    });
  });

  it('FR-003 answers 404 for a version that was never recorded', async () => {
    mockPrisma.research_proposal_versions.findMany.mockResolvedValue([]);
    await expect(service.getVersion(CONTEXT, PROJECT, 9)).rejects.toMatchObject(
      { code: ErrorCode.RESOURCE_NOT_FOUND },
    );
  });

  it('FR-003 pages the version list at most 100 per request', async () => {
    await service.listVersions(CONTEXT, PROJECT, { limit: 100, cursor: 200 });
    expect(mockPrisma.research_proposal_versions.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          tenant_id: TENANT,
          project_id: PROJECT,
          version: { gt: 200 },
        },
        take: 101,
      }),
    );
  });

  it('FR-003 pages the version list by keyset and states the mode', async () => {
    mockPrisma.research_proposal_versions.findMany.mockResolvedValue([
      row(1, 'submitted', DIGEST_A),
      row(2, 'superseded', DIGEST_B),
    ]);
    await expect(
      service.listVersions(CONTEXT, PROJECT, { limit: 1 }),
    ).resolves.toMatchObject({
      items: [{ version: 1 }],
      limit: 1,
      next_cursor: 1,
      pagination: 'LIVE_KEYSET',
    });
    await expect(
      service.listVersions(CONTEXT, PROJECT, { limit: 2 }),
    ).resolves.toMatchObject({ next_cursor: null });
  });
});
