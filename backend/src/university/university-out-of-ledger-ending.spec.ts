import {
  ids,
  lifecycleDatabase,
} from './university-lifecycles-http.spec-helper';
import { ResearchGovernanceService } from './panels/research-governance.service';
import type { ResearchGovernanceCommand } from './panels/research-governance-command';
import { UniversityResearchCapabilityService } from './university-research-capability.service';
import { findLivePanelRow } from './university-research-review.helper';
import { universityTestRequest } from './university-test-context.spec-helper';
import { universityAuthorizationContext } from './university-authorization-context.helper';
import { researchDecisionCommand } from './university-governance-http.helper';

jest.mock('../audit/integrity/audit-legacy-with-fact.helper', () => ({
  writeAuditWithFact: jest.fn().mockResolvedValue({ id: 'audit-one' }),
}));

const holder = '50000000-0000-4000-8000-000000000001';
const staffId = '60000000-0000-4000-8000-000000000001';
const projectId = '70000000-0000-4000-8000-000000000001';
const grantId = 'a0000000-0000-4000-8000-000000000001';
const panelId = 'a0000000-0000-4000-8000-000000000002';
const start = new Date('2030-01-01T00:00:00Z');
const from = new Date('2030-01-02T00:00:00Z');
const to = new Date('2031-01-01T00:00:00Z');

beforeEach(() => jest.useFakeTimers().setSystemTime(start));
afterEach(() => jest.useRealTimers());

function context(tenant: string, actor: string, school: string) {
  return universityAuthorizationContext(
    universityTestRequest(tenant, actor, 'admin', school),
  );
}

/** Rows the owner recorded outside the code: no ledger origin exists. */
function fixture() {
  const db = lifecycleDatabase();
  const scope = { tenant_id: ids.tenant, organization_id: ids.school };
  const window = { valid_from: new Date('2029-01-01T00:00:00Z'), valid_to: to };
  db.tables.profiles.push({
    id: holder,
    tenant_id: ids.tenant,
    status: 'active',
    archived_at: null,
  });
  // Appended: the named approvers must stay members of the school (FR-022).
  db.tables.user_roles.push({ id: 'member', user_id: holder, ...scope });
  db.tables.staff = [
    { id: staffId, user_id: holder, deleted_at: null, ...scope },
  ];
  db.tables.research_projects = [
    {
      id: projectId,
      tenant_id: ids.tenant,
      student_program_enrollments: {
        tenant_id: ids.tenant,
        programs: { ...scope },
      },
    },
  ];
  db.tables.research_capability_grants = [
    {
      id: grantId,
      user_id: holder,
      capability: 'research.ethics.approve',
      revoked_at: null,
      ...scope,
      ...window,
    },
  ];
  db.tables.research_panel_members = [
    {
      id: panelId,
      staff_id: staffId,
      project_id: projectId,
      ...scope,
      ...window,
    },
  ];
  db.nominate('university.research_panels');
  db.nominate('university.research_capabilities');
  db.nominate('university.research_capabilities', holder);
  const service = new ResearchGovernanceService(db.prisma);
  const reads = {
    revoke: async () =>
      new UniversityResearchCapabilityService(db.prisma).holdsCapability(
        context(ids.tenant, holder, ids.school),
        'research.ethics.approve',
        ids.school,
      ),
    end: async () =>
      !!(await findLivePanelRow(
        db.prisma,
        ids.tenant,
        ids.school,
        projectId,
        staffId,
      )),
  };
  return { db, service, reads };
}

function command(
  action: 'end' | 'revoke',
  intent = '80000000-0000-4000-8000-000000000001',
): ResearchGovernanceCommand {
  return {
    action,
    organizationId: ids.school,
    subjectUserId: holder,
    intentId: intent,
    reason: 'Institution recorded its decision',
    evidence: 'Independent review record',
    provenance: 'Institution register, item 1',
    validFrom: from,
    validTo: to,
    ...(action === 'end'
      ? { projectId, resourceId: panelId }
      : { capability: 'research.ethics.approve', resourceId: grantId }),
  };
}
const approver = () => context(ids.tenant, ids.publisher, ids.school);

it.each(['end', 'revoke'] as const)(
  '%s: a school-named approver ends a row recorded outside the ledger and the reader stops honouring it',
  async (action) => {
    const f = fixture();
    const rows = () =>
      JSON.stringify([
        f.db.tables.research_capability_grants,
        f.db.tables.research_panel_members,
      ]);
    const before = rows();
    const decision = await f.service.decide(approver(), command(action));
    expect(decision).toMatchObject({
      action,
      supersedes_id: null,
      resource_id: action === 'end' ? panelId : grantId,
    });
    expect(await f.reads[action]()).toBe(true);
    jest.setSystemTime(new Date('2030-01-03T00:00:00Z'));
    expect(await f.reads[action]()).toBe(false);
    expect(rows()).toBe(before);
    await expect(
      f.service.decide(approver(), {
        ...command(action, '80000000-0000-4000-8000-000000000002'),
        validFrom: new Date('2030-01-04T00:00:00Z'),
      }),
    ).rejects.toMatchObject({
      response: { code: 'RESEARCH_GOVERNANCE_BASE_CONFLICT' },
    });
  },
);

it.each(['end', 'revoke'] as const)(
  '%s: another tenant, another school, the holder and an unnamed person cannot end it',
  async (action) => {
    const f = fixture();
    for (const [actor, code] of [
      [context(ids.foreign, ids.publisher, ids.school), 'APPROVER_NOT_NAMED'],
      [context(ids.tenant, ids.publisher, ids.sibling), undefined],
      [
        context(ids.tenant, holder, ids.school),
        'RESEARCH_GOVERNANCE_SELF_DECISION',
      ],
      [context(ids.tenant, ids.author, ids.school), 'APPROVER_NOT_NAMED'],
    ] as const) {
      await expect(
        f.service.decide(actor, command(action)),
      ).rejects.toMatchObject(code ? { response: { code } } : { status: 403 });
    }
    expect(f.db.tables.research_governance_decisions ?? []).toHaveLength(0);
  },
);

it.each(['end', 'revoke'] as const)(
  '%s: the loaded row must match tenant, school, subject and project or capability',
  async (action) => {
    const table =
      action === 'end'
        ? 'research_panel_members'
        : 'research_capability_grants';
    for (const mismatch of [
      { tenant_id: ids.foreign },
      { organization_id: ids.sibling },
      action === 'end' ? { staff_id: 'other' } : { user_id: ids.author },
      action === 'end'
        ? { project_id: 'other' }
        : { capability: 'research.result.issue' },
    ]) {
      const f = fixture();
      Object.assign(f.db.tables[table][0], mismatch);
      await expect(
        f.service.decide(approver(), command(action)),
      ).rejects.toMatchObject({
        response: { code: 'RESEARCH_GOVERNANCE_BASE_CONFLICT' },
      });
      expect(f.db.tables.research_governance_decisions ?? []).toHaveLength(0);
    }
  },
);

/** The holder left: no role row, an archived profile and a closed staff row. */
function departed() {
  const f = fixture();
  f.db.tables.user_roles = f.db.tables.user_roles.filter(
    (row) => row.user_id !== holder,
  );
  Object.assign(
    f.db.tables.profiles.find((row) => row.id === holder)!,
    {
      status: 'inactive',
      archived_at: start,
    },
  );
  Object.assign(f.db.tables.staff[0], { deleted_at: start });
  return f;
}

it.each(['end', 'revoke'] as const)(
  '%s: a holder who has left the school can still be ended, outside the ledger',
  async (action) => {
    const f = departed();
    await expect(
      f.service.decide(approver(), command(action)),
    ).resolves.toMatchObject({
      action,
      resource_id: action === 'end' ? panelId : grantId,
    });
  },
);

it.each(['end', 'revoke'] as const)(
  '%s: a holder who has left the school can still be ended from a ledger origin',
  async (action) => {
    const f = departed();
    const resourceId = action === 'end' ? panelId : grantId;
    f.db.tables.research_governance_decisions = [
      {
        id: 'origin',
        tenant_id: ids.tenant,
        organization_id: ids.school,
        subject_user_id: holder,
        project_id: action === 'end' ? projectId : null,
        capability: action === 'end' ? null : 'research.ethics.approve',
        action: action === 'end' ? 'appoint' : 'issue',
        resource_id: resourceId,
        valid_from: start,
        valid_to: to,
      },
    ];
    await expect(
      f.service.decide(approver(), {
        ...command(action),
        resourceId: undefined,
        supersedesId: 'origin',
      }),
    ).resolves.toMatchObject({ supersedes_id: 'origin' });
  },
);

it.each(['appoint', 'issue'] as const)(
  '%s: a new decision still needs the person to hold a role in the school',
  async (action) => {
    const f = departed();
    await expect(
      f.service.decide(approver(), {
        ...command(action === 'appoint' ? 'end' : 'revoke'),
        action,
        resourceId: undefined,
      }),
    ).rejects.toMatchObject({
      response: { code: 'RESEARCH_GOVERNANCE_SUBJECT_NOT_FOUND' },
    });
    expect(f.db.tables.research_governance_decisions ?? []).toHaveLength(0);
  },
);

it('a panel row is ended only for the person whose staff record it names', async () => {
  for (const mismatch of [
    { user_id: ids.author },
    { tenant_id: ids.foreign },
  ]) {
    const f = departed();
    Object.assign(f.db.tables.staff[0], mismatch);
    await expect(
      f.service.decide(approver(), command('end')),
    ).rejects.toMatchObject({
      response: { code: 'RESEARCH_GOVERNANCE_BASE_CONFLICT' },
    });
  }
});

it('the route body carries resource_id into the command the service receives', () => {
  expect(
    researchDecisionCommand(
      {
        organization_id: ids.school,
        subject_user_id: holder,
        intent_id: 'intent',
        reason: 'r',
        evidence: 'e',
        provenance: 'p',
        valid_from: from,
        valid_to: to,
        capability: 'research.ethics.approve',
        resource_id: grantId,
      },
      'revoke',
    ),
  ).toMatchObject({ action: 'revoke', resourceId: grantId });
});

it('a row with a ledger origin is ended only through supersedes_id, and an ending names exactly one base', async () => {
  const f = fixture();
  f.db.tables.research_governance_decisions = [
    {
      id: 'origin',
      tenant_id: ids.tenant,
      organization_id: ids.school,
      action: 'issue',
      resource_id: grantId,
    },
  ];
  await expect(
    f.service.decide(approver(), command('revoke')),
  ).rejects.toMatchObject({
    response: { code: 'RESEARCH_GOVERNANCE_BASE_CONFLICT' },
  });
  for (const bad of [
    { ...command('revoke'), supersedesId: 'origin' },
    { ...command('revoke'), resourceId: undefined },
    { ...command('revoke'), action: 'issue' as const },
  ]) {
    await expect(f.service.decide(approver(), bad)).rejects.toMatchObject({
      response: { code: 'RESEARCH_GOVERNANCE_INPUT_INVALID' },
    });
  }
});
