import { Test, TestingModule } from '@nestjs/testing';
import { UniversityResearchGrantsService } from './university-research-grants.service';
import { UniversityResearchCapabilityService } from './university-research-capability.service';
import { RESEARCH_CAPABILITY } from './research-capability.helper';
import { PrismaService } from '../prisma/prisma.service';
import { ErrorCode } from '../common/errors/error-codes';
import { universityTestContext } from './university-test-context.spec-helper';
import type { CreatePurposeGrantDto } from './dto/university-research-drafts.dto';

/**
 * PR #564 P1 / OWNER-GRANT-001 / FR-010 / FR-022. A role label is not authority
 * to issue a research data grant: issuance needs an independently configured
 * research.grant.issue capability and may never name the issuer as the holder.
 */
describe('FR-010 purpose grant issuance authority (grants service)', () => {
  let grants: UniversityResearchGrantsService;

  const TENANT = 'tenant-1';
  const ORG = 'org-a';
  const PROJECT = 'proj-1';
  const OTHER_USER = 'user-other';
  const INTENT = '77777777-7777-4777-8777-777777777777';

  const HOD = universityTestContext(TENANT, 'user-hod', 'hod', ORG);
  const REGISTRAR = universityTestContext(
    TENANT,
    'user-registrar',
    'registrar',
    ORG,
  );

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
    research_data_grants: { create: jest.fn() },
    audit_logs: { create: jest.fn() },
  };
  const mockPrisma = {
    research_projects: { findFirst: jest.fn() },
    research_capability_grants: { findMany: jest.fn() },
    research_data_grants: {
      findFirst: jest.fn(),
      findMany: jest.fn(),
      create: jest.fn(),
    },
    audit_logs: { create: jest.fn() },
    $transaction: jest.fn(),
  };

  const dto = (
    holder: string,
    purpose: CreatePurposeGrantDto['purpose'],
  ): CreatePurposeGrantDto => ({
    intent_id: INTENT,
    holder_user_id: holder,
    purpose,
  });

  /** The configured authority: a current grant row for the named user only. */
  const issuerAuthorityFor = (userId: string) =>
    mockPrisma.research_capability_grants.findMany.mockImplementation(
      async ({ where }: { where: { user_id: string; capability: string } }) =>
        where.user_id === userId &&
        where.capability === RESEARCH_CAPABILITY.GRANT_ISSUE
          ? [
              {
                organization_id: ORG,
                valid_from: new Date(0),
                valid_to: null,
                revoked_at: null,
              },
            ]
          : [],
    );

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UniversityResearchGrantsService,
        UniversityResearchCapabilityService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();
    grants = module.get(UniversityResearchGrantsService);
    mockPrisma.research_projects.findFirst.mockResolvedValue(project);
    mockPrisma.research_capability_grants.findMany.mockResolvedValue([]);
    mockPrisma.research_data_grants.findFirst.mockResolvedValue(null);
    mockPrisma.$transaction.mockImplementation(
      async (fn: (tx: unknown) => unknown) => fn(mockTx),
    );
    mockTx.research_data_grants.create.mockImplementation(
      async ({ data }: { data: Record<string, unknown> }) => ({
        id: 'g-1',
        ...data,
      }),
    );
  });

  afterEach(() => jest.resetAllMocks());

  const expectNothingWritten = () => {
    expect(mockPrisma.$transaction).not.toHaveBeenCalled();
    expect(mockPrisma.research_data_grants.create).not.toHaveBeenCalled();
    expect(mockTx.research_data_grants.create).not.toHaveBeenCalled();
  };

  it.each(['draft_access', 'participant_data'] as const)(
    'a school HOD cannot grant themselves %s: refused, no row written',
    async (purpose) => {
      issuerAuthorityFor('user-hod');
      await expect(
        grants.createGrant(HOD, PROJECT, dto('user-hod', purpose)),
      ).rejects.toMatchObject({
        code: ErrorCode.RESEARCH_CONFLICT_OF_INTEREST,
      });
      expectNothingWritten();
    },
  );

  it('a registrar cannot grant themselves participant_data even with the capability', async () => {
    issuerAuthorityFor('user-registrar');
    await expect(
      grants.createGrant(
        REGISTRAR,
        PROJECT,
        dto('user-registrar', 'participant_data'),
      ),
    ).rejects.toMatchObject({ code: ErrorCode.RESEARCH_CONFLICT_OF_INTEREST });
    expectNothingWritten();
  });

  it.each([
    ['HOD', HOD],
    ['registrar', REGISTRAR],
  ] as const)(
    'a %s without the grant-issuing capability is refused (role label is no authority), no row written',
    async (_label, context) => {
      await expect(
        grants.createGrant(
          context,
          PROJECT,
          dto(OTHER_USER, 'participant_data'),
        ),
      ).rejects.toMatchObject({ code: ErrorCode.RESEARCH_AUTHORITY_MISSING });
      expectNothingWritten();
    },
  );

  it('fails closed when no issuing authority is configured at all', async () => {
    mockPrisma.research_capability_grants.findMany.mockResolvedValue([]);
    await expect(
      grants.createGrant(HOD, PROJECT, dto(OTHER_USER, 'draft_access')),
    ).rejects.toMatchObject({ code: ErrorCode.RESEARCH_AUTHORITY_MISSING });
    expectNothingWritten();
    expect(mockPrisma.audit_logs.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        action: 'research.authority.denied',
        status: 'denied',
      }),
    });
  });

  it('a capability held by someone else does not authorise the caller', async () => {
    issuerAuthorityFor('user-someone-else');
    await expect(
      grants.createGrant(HOD, PROJECT, dto(OTHER_USER, 'draft_access')),
    ).rejects.toMatchObject({ code: ErrorCode.RESEARCH_AUTHORITY_MISSING });
    expectNothingWritten();
  });

  it('a holder of the capability can grant another user, recording the issuer', async () => {
    issuerAuthorityFor('user-hod');
    const created = await grants.createGrant(
      HOD,
      PROJECT,
      dto(OTHER_USER, 'draft_access'),
    );
    expect(created).toMatchObject({
      holder_user_id: OTHER_USER,
      granted_by: 'user-hod',
      purpose: 'draft_access',
    });
    expect(mockTx.research_data_grants.create).toHaveBeenCalledTimes(1);
  });

  it('an exact replay by the capability holder returns the committed row', async () => {
    issuerAuthorityFor('user-hod');
    const committed = {
      id: 'g-9',
      purpose: 'draft_access',
      project_id: PROJECT,
      holder_user_id: OTHER_USER,
    };
    mockPrisma.research_data_grants.findFirst.mockResolvedValueOnce(committed);
    await expect(
      grants.createGrant(HOD, PROJECT, dto(OTHER_USER, 'draft_access')),
    ).resolves.toBe(committed);
    expectNothingWritten();
  });
});
