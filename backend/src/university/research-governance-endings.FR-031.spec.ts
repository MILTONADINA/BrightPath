/**
 * Feature 77 FR-031: a recorded ending or revocation stops the authority on the
 * next request, whatever effective time it states, and nobody decides about
 * themselves. The real governance service writes the decision; the real
 * capability, seat and current reads answer it.
 */
import {
  PERSON,
  SCHOOL,
  TENANT,
  type GrantWorld,
} from '../auth/role-grants/named-grant-route.spec-helper';
import type { PrismaService } from '../prisma/prisma.service';
import { ResearchGovernanceService } from './panels/research-governance.service';
import { currentGovernanceResource } from './panels/research-governance-read.helper';
import type { ResearchGovernanceCommand } from './panels/research-governance-command';
import {
  approverWorld,
  atDay,
  SECOND,
} from './research-policy-world.spec-helper';
import { UniversityResearchCapabilityService } from './university-research-capability.service';
import { findLivePanelRow } from './university-research-review.helper';
import { universityTestContext } from './university-test-context.spec-helper';

jest.mock('../audit/integrity/audit-legacy-with-fact.helper', () => ({
  writeAuditWithFact: jest.fn().mockResolvedValue({}),
}));

const PROJECT = '11111111-1111-4111-8111-111111111111';
const STAFF = '33333333-3333-4333-8333-333333333333';
const RESOURCE = '88888888-8888-4888-8888-888888888888';
const CAPABILITY = 'research.examiner.appoint';

const approver = universityTestContext(TENANT, PERSON, 'teacher', SCHOOL);
const subject = universityTestContext(TENANT, SECOND, 'teacher', SCHOOL);
const scope = { tenant_id: TENANT, organization_id: SCHOOL };
const until = new Date('2031-01-01T00:00:00Z');

function world() {
  atDay('2030-01-01');
  const built = approverWorld([
    'university.research_capabilities',
    'university.research_panels',
  ]);
  built.rows('research_projects').push({
    id: PROJECT,
    tenant_id: TENANT,
    student_program_enrollments: {
      tenant_id: TENANT,
      programs: { tenant_id: TENANT, organization_id: SCHOOL },
    },
  });
  built.rows('staff').push({
    id: STAFF,
    ...scope,
    user_id: SECOND,
    deleted_at: null,
  });
  return built;
}

const db = (built: GrantWorld) => built.db as unknown as PrismaService;

/** An ending that states an effective time months ahead. */
function ending(
  action: 'end' | 'revoke',
  changes: Partial<ResearchGovernanceCommand> = {},
): ResearchGovernanceCommand {
  return {
    action,
    organizationId: SCHOOL,
    subjectUserId: SECOND,
    intentId: '99999999-9999-4999-8999-999999999999',
    reason: 'institution review',
    evidence: 'minutes-1',
    provenance: 'institution committee',
    validFrom: new Date('2030-06-01T00:00:00Z'),
    validTo: until,
    resourceId: RESOURCE,
    ...(action === 'end' ? { projectId: PROJECT } : { capability: CAPABILITY }),
    ...changes,
  };
}

afterEach(() => jest.useRealTimers());

it('a revocation recorded with a later time stops the capability on the next request', async () => {
  const built = world();
  built.rows('research_capability_grants').push({
    id: RESOURCE,
    ...scope,
    user_id: SECOND,
    capability: CAPABILITY,
    revoked_at: null,
    valid_from: new Date('2020-01-01T00:00:00Z'),
    valid_to: until,
  });
  const holds = () =>
    new UniversityResearchCapabilityService(db(built)).holdsCapability(
      subject,
      CAPABILITY,
      SCHOOL,
    );
  await expect(holds()).resolves.toBe(true);

  await new ResearchGovernanceService(db(built)).decide(
    approver,
    ending('revoke'),
  );

  await expect(holds()).resolves.toBe(false);
});

it('an ending recorded with a later time closes the panel seat on the next request', async () => {
  const built = world();
  built.rows('research_panel_members').push({
    id: RESOURCE,
    ...scope,
    project_id: PROJECT,
    staff_id: STAFF,
    valid_from: new Date('2020-01-01T00:00:00Z'),
    valid_to: until,
  });
  const seat = () =>
    findLivePanelRow(db(built), TENANT, SCHOOL, PROJECT, STAFF);
  await expect(seat()).resolves.toMatchObject({ id: RESOURCE });

  await new ResearchGovernanceService(db(built)).decide(
    approver,
    ending('end'),
  );

  await expect(seat()).resolves.toBeNull();
});

it('the ledger current read drops an issue once its revocation is recorded', async () => {
  const built = world();
  const service = new ResearchGovernanceService(db(built));
  const issued = await service.decide(approver, {
    ...ending('revoke'),
    action: 'issue',
    resourceId: undefined,
    validFrom: new Date('2030-01-02T00:00:00Z'),
  });
  atDay('2030-01-03');
  const current = () =>
    currentGovernanceResource(
      db(built),
      TENANT,
      SCHOOL,
      issued.resource_id,
      'issue',
      new Date(),
    );
  await expect(current()).resolves.toBe(true);

  await service.decide(approver, {
    ...ending('revoke'),
    intentId: '99999999-9999-4999-8999-999999999998',
    resourceId: undefined,
    supersedesId: issued.id,
  });

  await expect(current()).resolves.toBe(false);
});

it.each(['appoint', 'end', 'issue', 'revoke'] as const)(
  'nobody records their own %s',
  async (action) => {
    const built = world();
    const panel = action === 'appoint' || action === 'end';
    const starting = action === 'appoint' || action === 'issue';

    await expect(
      new ResearchGovernanceService(db(built)).decide(approver, {
        ...ending(panel ? 'end' : 'revoke'),
        action,
        subjectUserId: PERSON,
        ...(starting ? { resourceId: undefined } : {}),
      }),
    ).rejects.toMatchObject({
      response: { code: 'RESEARCH_GOVERNANCE_SELF_DECISION' },
    });
    expect(built.rows('research_governance_decisions')).toEqual([]);
  },
);
