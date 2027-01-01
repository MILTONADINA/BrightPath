import { fenceRaw } from './research-fence.spec-helper';
import { auditFactsFake } from '../audit/integrity/testing/audit-facts.spec-helper';
import { NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { universityTestContext } from './university-test-context.spec-helper';
import { UniversityResearchGrantsService } from './university-research-grants.service';
import { UniversityResearchCapabilityService } from './university-research-capability.service';
import { RESEARCH_CAPABILITY } from './research-capability.helper';
import type { CreatePurposeGrantDto } from './dto/university-research-drafts.dto';

/** FR-010 purpose grants: creation, intent replay and concurrent duplicates. */
describe('FR-010 UniversityResearchGrantsService.createGrant', () => {
  const TENANT = 'tenant-1';
  const ORG = 'org-a';
  const PROJECT = 'proj-1';
  const HOLDER = 'user-collab';
  const CONTEXT = universityTestContext(TENANT, 'user-sup', 'lecturer', ORG);
  // FR-024: every research data grant carries a future valid_to.
  const VALID_TO = new Date(Date.now() + 86_400_000).toISOString();
  const dto: CreatePurposeGrantDto = {
    intent_id: '77777777-7777-4777-8777-777777777777',
    holder_user_id: HOLDER,
    purpose: 'participant_data',
    valid_to: VALID_TO,
  };
  const tx = {
    research_data_grants: { create: jest.fn(), updateMany: jest.fn() },
    ...auditFactsFake(),
    ...fenceRaw(),
    audit_logs: { create: jest.fn() },
  };
  const prisma = {
    research_projects: { findFirst: jest.fn() },
    staff: { findFirst: jest.fn() },
    students: { findFirst: jest.fn() },
    research_proposal_versions: { findFirst: jest.fn() },
    research_data_grants: { findFirst: jest.fn(), findMany: jest.fn() },
    research_governance_decisions: { findFirst: jest.fn() },
    research_capability_grants: { findMany: jest.fn() },
    user_roles: { findFirst: jest.fn() },
    ...auditFactsFake(),
    ...fenceRaw(),
    audit_logs: { create: jest.fn() },
    $transaction: jest.fn(),
  };
  /** The configured research.grant.issue authority, in the project's school. */
  const issuerGrant = {
    organization_id: ORG,
    valid_from: new Date(0),
    valid_to: null,
    revoked_at: null,
  };
  let service: UniversityResearchGrantsService;
  const code = (e: unknown) => (e as DomainException).code;

  beforeEach(async () => {
    jest.clearAllMocks();
    Object.assign(tx, {
      research_capability_grants: prisma.research_capability_grants,
      research_governance_decisions: prisma.research_governance_decisions,
    });
    const module = await Test.createTestingModule({
      providers: [
        UniversityResearchGrantsService,
        UniversityResearchCapabilityService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(UniversityResearchGrantsService);
    prisma.research_projects.findFirst.mockResolvedValue({
      id: PROJECT,
      supervisor_id: 'staff-sup',
      proposal_version: 1,
      student_program_enrollments: {
        student_id: 'student-1',
        program_id: 'prog-1',
        programs: { organization_id: ORG },
      },
    });
    prisma.staff.findFirst.mockResolvedValue({ id: 'staff-sup' });
    prisma.research_data_grants.findFirst.mockResolvedValue(null);
    prisma.research_capability_grants.findMany.mockResolvedValue([issuerGrant]);
    // FR-024: the holder is a member of this tenant in the project's school.
    prisma.user_roles.findFirst.mockResolvedValue({ id: 'role-holder' });
    prisma.$transaction.mockImplementation(
      async (fn: (t: unknown) => unknown) => fn(tx),
    );
    tx.research_data_grants.create.mockImplementation(
      async ({ data }: { data: Record<string, unknown> }) => ({
        id: 'g-1',
        ...data,
      }),
    );
  });

  it('creates a tenant- and school-scoped grant and audits it', async () => {
    await expect(
      service.createGrant(CONTEXT, PROJECT, dto),
    ).resolves.toMatchObject({
      id: 'g-1',
      tenant_id: TENANT,
      organization_id: ORG,
      project_id: PROJECT,
      holder_user_id: HOLDER,
      purpose: 'participant_data',
      granted_by: 'user-sup',
    });
    expect(prisma.research_data_grants.findFirst).toHaveBeenCalledWith({
      where: {
        tenant_id: TENANT,
        organization_id: ORG,
        intent_id: dto.intent_id,
      },
    });
    expect(prisma.research_data_grants.findFirst).toHaveBeenCalledWith({
      where: {
        tenant_id: TENANT,
        organization_id: ORG,
        project_id: PROJECT,
        holder_user_id: HOLDER,
        purpose: 'participant_data',
        active: true,
        revoked_at: null,
        valid_to: { gt: expect.any(Date) },
      },
    });
    expect(prisma.research_capability_grants.findMany).toHaveBeenCalledWith({
      where: {
        tenant_id: TENANT,
        user_id: 'user-sup',
        organization_id: ORG,
        capability: RESEARCH_CAPABILITY.GRANT_ISSUE,
      },
      take: 100,
    });
    expect(tx.audit_logs.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        action: 'research.grant.created',
        resource_id: 'g-1',
        school_id: ORG,
        changes: { purpose: 'participant_data', expires: true },
      }),
    });
  });

  it('replays a committed intent that matches project, holder and purpose', async () => {
    const committed = {
      id: 'g-0',
      purpose: dto.purpose,
      project_id: PROJECT,
      holder_user_id: HOLDER,
      granted_by: 'user-sup',
      valid_to: new Date(VALID_TO),
    };
    prisma.research_data_grants.findFirst.mockResolvedValueOnce(committed);
    await expect(service.createGrant(CONTEXT, PROJECT, dto)).resolves.toBe(
      committed,
    );
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it.each([
    ['purpose', { purpose: 'draft_access' }],
    ['project', { project_id: 'proj-other' }],
    ['holder', { holder_user_id: 'someone-else' }],
  ])('refuses a reused intent with a different %s', async (_label, over) => {
    prisma.research_data_grants.findFirst.mockResolvedValueOnce({
      id: 'g-0',
      purpose: dto.purpose,
      project_id: PROJECT,
      holder_user_id: HOLDER,
      valid_to: new Date(VALID_TO),
      ...over,
    });
    const error = await service
      .createGrant(CONTEXT, PROJECT, dto)
      .catch((e: unknown) => e);
    expect(code(error)).toBe(ErrorCode.RESEARCH_INTENT_CONFLICT);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('maps a concurrent duplicate to an intent conflict and rethrows other failures', async () => {
    prisma.$transaction.mockRejectedValueOnce(
      new Prisma.PrismaClientKnownRequestError('dup', {
        code: 'P2002',
        clientVersion: 't',
      }),
    );
    expect(
      code(
        await service
          .createGrant(CONTEXT, PROJECT, dto)
          .catch((e: unknown) => e),
      ),
    ).toBe(ErrorCode.RESEARCH_INTENT_CONFLICT);
    const boom = new Error('db down');
    prisma.$transaction.mockRejectedValueOnce(boom);
    await expect(service.createGrant(CONTEXT, PROJECT, dto)).rejects.toBe(boom);
  });

  describe('FR-022 / OWNER-GRANT-001 issuance authority (PR #564 P1)', () => {
    const HOD = universityTestContext(TENANT, 'user-hod', 'hod', ORG);

    it('refuses a role label without research.grant.issue before any effect and audits it without the holder', async () => {
      prisma.research_capability_grants.findMany.mockResolvedValue([]);
      const error = await service
        .createGrant(HOD, PROJECT, dto)
        .catch((e: unknown) => e);
      expect(code(error)).toBe(ErrorCode.RESEARCH_AUTHORITY_MISSING);
      expect(prisma.research_data_grants.findFirst).not.toHaveBeenCalled();
      expect(prisma.$transaction).not.toHaveBeenCalled();
      expect(prisma.audit_logs.create).toHaveBeenCalledTimes(1);
      const denial = prisma.audit_logs.create.mock.calls[0][0] as {
        data: Record<string, unknown>;
      };
      expect(denial.data).toMatchObject({
        tenant_id: TENANT,
        action: 'research.authority.denied',
        resource_id: null,
        school_id: ORG,
        changes: { capability: RESEARCH_CAPABILITY.GRANT_ISSUE },
        status: 'denied',
      });
      expect(JSON.stringify(denial)).not.toContain(HOLDER);
      expect(JSON.stringify(denial)).not.toContain(PROJECT);
    });

    it('does not count a research.grant.issue grant held in another school', async () => {
      prisma.research_capability_grants.findMany.mockResolvedValue([
        { ...issuerGrant, organization_id: 'org-b' },
      ]);
      const error = await service
        .createGrant(CONTEXT, PROJECT, dto)
        .catch((e: unknown) => e);
      expect(code(error)).toBe(ErrorCode.RESEARCH_AUTHORITY_MISSING);
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it.each([
      ['revoked', { revoked_at: new Date(0) }],
      ['expired', { valid_to: new Date(1) }],
      ['not yet valid', { valid_from: new Date(Date.now() + 86_400_000) }],
    ])(
      'does not count a %s research.grant.issue grant',
      async (_label, over) => {
        prisma.research_capability_grants.findMany.mockResolvedValue([
          { ...issuerGrant, ...over },
        ]);
        const error = await service
          .createGrant(CONTEXT, PROJECT, dto)
          .catch((e: unknown) => e);
        expect(code(error)).toBe(ErrorCode.RESEARCH_AUTHORITY_MISSING);
        expect(prisma.research_data_grants.findFirst).not.toHaveBeenCalled();
        expect(prisma.$transaction).not.toHaveBeenCalled();
      },
    );

    it('answers 404 for a project outside the caller tenant or school, before any authority read', async () => {
      prisma.research_projects.findFirst.mockResolvedValue(null);
      const error = await service
        .createGrant(CONTEXT, PROJECT, dto)
        .catch((e: unknown) => e);
      expect(error).toBeInstanceOf(NotFoundException);
      expect(prisma.research_projects.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ id: PROJECT, tenant_id: TENANT }),
        }),
      );
      expect(prisma.research_capability_grants.findMany).not.toHaveBeenCalled();
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it.each(['draft_access', 'participant_data'] as const)(
      'refuses a %s self-grant as a conflict of interest, audited without the project',
      async (purpose) => {
        const error = await service
          .createGrant(CONTEXT, PROJECT, {
            ...dto,
            purpose,
            holder_user_id: 'user-sup',
          })
          .catch((e: unknown) => e);
        expect(code(error)).toBe(ErrorCode.RESEARCH_CONFLICT_OF_INTEREST);
        expect(prisma.research_data_grants.findFirst).not.toHaveBeenCalled();
        expect(prisma.$transaction).not.toHaveBeenCalled();
        const denial = prisma.audit_logs.create.mock.calls[0][0] as {
          data: Record<string, unknown>;
        };
        expect(denial.data).toMatchObject({
          action: 'research.grant.denied',
          resource_id: null,
          school_id: ORG,
          changes: { reason: 'SELF_GRANT' },
          status: 'denied',
        });
        expect(JSON.stringify(denial)).not.toContain(PROJECT);
      },
    );
  });
});
