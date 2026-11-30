import { Test } from '@nestjs/testing';
import { PrismaService } from '../prisma/prisma.service';
import { universityTestContext } from './university-test-context.spec-helper';
import { UniversityResearchGrantsService } from './university-research-grants.service';
import { UniversityResearchCapabilityService } from './university-research-capability.service';
import {
  fakeResearchPrisma,
  issueCapability,
  projectRow,
  type FakeResearchPrisma,
} from './research-grant-fake-prisma.spec-helper';

/**
 * OPEN QUESTION (feature 77 FR-024 holder eligibility, LB-07): who may HOLD a
 * research data grant? FR-022 asks for "a relationship check (supervisor,
 * examiner, panel, student, registrar scope)" on every read and write, but no
 * sentence of feature 77 or BLUEPRINT.md says which principals may be named as
 * a grant's holder: FR-010 and the Least privilege section name collaborators,
 * examiners and external reviewers as holders without a project relationship
 * rule, and FR-024 says only "a principal with a role membership in the same
 * tenant covering the project's school".
 *
 * Until the owner decides, this spec PINS today's behaviour so any change is
 * deliberate: any role row of the tenant covering the school qualifies,
 * whatever its label and whether it is a school row or a tenant-wide row, and
 * no relationship to the project is read. The one identical 404 for an
 * ineligible holder is covered in university-research-grants.FR-024.spec.ts.
 */
const TENANT = 'tenant-1';
const ORG = 'org-a';
const PROJECT = '11111111-1111-4111-8111-111111111111';
const ISSUER = 'user-issuer';
const ISSUER_CTX = universityTestContext(TENANT, ISSUER, 'registrar', ORG);
const VALID_TO = () => new Date(Date.now() + 86_400_000).toISOString();

describe('OPEN QUESTION FR-024 holder eligibility: pinned current behaviour', () => {
  let db: FakeResearchPrisma;
  let service: UniversityResearchGrantsService;
  let n = 0;

  beforeEach(async () => {
    db = fakeResearchPrisma();
    db.research_projects.rows.push(projectRow(PROJECT, TENANT, ORG));
    db.research_capability_grants.rows.push(
      issueCapability(TENANT, ORG, ISSUER),
    );
    const module = await Test.createTestingModule({
      providers: [
        UniversityResearchGrantsService,
        UniversityResearchCapabilityService,
        { provide: PrismaService, useValue: db },
      ],
    }).compile();
    service = module.get(UniversityResearchGrantsService);
  });

  const grantTo = (holder: string) =>
    service.createGrant(ISSUER_CTX, PROJECT, {
      intent_id: `00000000-0000-4000-8000-${String(++n).padStart(12, '0')}`,
      holder_user_id: holder,
      purpose: 'draft_access',
      valid_to: VALID_TO(),
    });

  it.each([
    ['a school row labelled student', ORG, 'student'],
    ['a school row labelled parent', ORG, 'parent'],
    ['a tenant-wide row labelled student', null, 'student'],
    ['a tenant-wide row labelled admin', null, 'admin'],
  ])(
    'OPEN QUESTION holder eligibility: %s qualifies today',
    async (_label, organizationId, role) => {
      db.user_roles.rows.push({
        id: 'r-holder',
        user_id: 'user-holder',
        tenant_id: TENANT,
        organization_id: organizationId,
        role,
      });
      await expect(grantTo('user-holder')).resolves.toMatchObject({
        holder_user_id: 'user-holder',
      });
    },
  );

  it('OPEN QUESTION holder eligibility: no project relationship is read today', async () => {
    db.user_roles.rows.push({
      id: 'r-holder',
      user_id: 'user-holder',
      tenant_id: TENANT,
      organization_id: ORG,
      role: 'lecturer',
    });
    await grantTo('user-holder');
    // The holder check reads user_roles only: no supervisor, examiner, panel
    // or collaborator table is consulted (the fake would throw on any).
    expect(db.user_roles.findFirst).toHaveBeenCalledWith({
      where: {
        user_id: 'user-holder',
        tenant_id: TENANT,
        OR: [{ organization_id: ORG }, { organization_id: null }],
      },
      select: { id: true },
    });
  });
});
