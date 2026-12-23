import { governedResearchFixture } from './university-governance-readers.spec-helper';
import { auditFactsFake } from '../audit/integrity/testing/audit-facts.spec-helper';
import { Test, TestingModule } from '@nestjs/testing';
import { UniversityResearchCapabilityService } from './university-research-capability.service';
import { PrismaService } from '../prisma/prisma.service';
import { RESEARCH_CAPABILITY_IDS } from '../common/capabilities/research-supervision.capabilities';
import { RESEARCH_CAPABILITY } from './research-capability.helper';
import { universityTestContext } from './university-test-context.spec-helper';
import type { ResearchCapability } from './research-capability.helper';

/**
 * FR-001 - the research capability vocabulary is one closed catalogue
 * (common/capabilities/research-supervision.capabilities.ts). A capability is held
 * only by a current grant for exactly that id; an id outside the catalogue is never
 * held and never queries grants.
 */
const ORG = 'org-a';
const CONTEXT = universityTestContext('tenant-1', 'user-1', 'admin', ORG);

describe('FR-001 research capability catalogue (UniversityResearchCapabilityService)', () => {
  let service: UniversityResearchCapabilityService;
  const mockPrisma = {
    ...governedResearchFixture(),
    research_capability_grants: { findMany: jest.fn() },
    ...auditFactsFake(),
    audit_logs: { create: jest.fn() },
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UniversityResearchCapabilityService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();
    service = module.get(UniversityResearchCapabilityService);
    mockPrisma.research_capability_grants.findMany.mockResolvedValue([
      {
        id: 'capability-fixture',
        organization_id: ORG,
        valid_from: new Date('2020-01-01T00:00:00Z'),
        valid_to: null,
        revoked_at: null,
      },
    ]);
  });

  it('FR-001 keeps the helper map and the catalogue array in step', () => {
    expect(Object.values(RESEARCH_CAPABILITY).sort()).toEqual(
      [...RESEARCH_CAPABILITY_IDS].sort(),
    );
  });

  it('FR-001 holds a catalogued capability only through a current grant in the school', async () => {
    expect(
      await service.holdsCapability(
        CONTEXT,
        RESEARCH_CAPABILITY.ETHICS_APPROVE,
        ORG,
      ),
    ).toBe(true);
    expect(
      await service.holdsCapability(
        CONTEXT,
        RESEARCH_CAPABILITY.ETHICS_APPROVE,
        'org-b',
      ),
    ).toBe(false);
  });

  it('FR-001 never holds an id outside the catalogue and does not read grants for it', async () => {
    const unlisted: string = 'research.everything.admin';
    const outside = unlisted as ResearchCapability;

    expect(await service.holdsCapability(CONTEXT, outside, ORG)).toBe(false);
    expect(
      mockPrisma.research_capability_grants.findMany,
    ).not.toHaveBeenCalled();
  });
});
