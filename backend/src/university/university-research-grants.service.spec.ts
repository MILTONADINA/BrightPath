import { Test } from '@nestjs/testing';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { universityTestContext } from './university-test-context.spec-helper';
import { UniversityResearchGrantsService } from './university-research-grants.service';
import type { CreatePurposeGrantDto } from './dto/university-research-drafts.dto';

/** FR-010 purpose grants: creation, intent replay and concurrent duplicates. */
describe('FR-010 UniversityResearchGrantsService.createGrant', () => {
  const TENANT = 'tenant-1';
  const ORG = 'org-a';
  const PROJECT = 'proj-1';
  const HOLDER = 'user-collab';
  const CONTEXT = universityTestContext(TENANT, 'user-sup', 'lecturer', ORG);
  const dto: CreatePurposeGrantDto = {
    intent_id: '77777777-7777-4777-8777-777777777777',
    holder_user_id: HOLDER,
    purpose: 'participant_data',
  };
  const tx = {
    research_data_grants: { create: jest.fn() },
    audit_logs: { create: jest.fn() },
  };
  const prisma = {
    research_projects: { findFirst: jest.fn() },
    staff: { findFirst: jest.fn() },
    research_data_grants: { findFirst: jest.fn(), findMany: jest.fn() },
    $transaction: jest.fn(),
  };
  let service: UniversityResearchGrantsService;
  const code = (e: unknown) => (e as DomainException).code;

  beforeEach(async () => {
    jest.clearAllMocks();
    const module = await Test.createTestingModule({
      providers: [
        UniversityResearchGrantsService,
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
      where: { tenant_id: TENANT, intent_id: dto.intent_id },
    });
    expect(tx.audit_logs.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        action: 'research.grant.created',
        resource_id: 'g-1',
        school_id: ORG,
        changes: { purpose: 'participant_data' },
      }),
    });
  });

  it('replays a committed intent that matches project, holder and purpose', async () => {
    const committed = {
      id: 'g-0',
      purpose: dto.purpose,
      project_id: PROJECT,
      holder_user_id: HOLDER,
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
});
