import { asPrisma } from '../common/testing/prisma-double.spec-helper';
import {
  buildTertiaryPrisma,
  type Tables,
} from './university-tertiary-prisma.spec-helper';
import { universityTestContext } from './university-test-context.spec-helper';
import { UniversityResearchCapabilityService } from './university-research-capability.service';
import { findLivePanelRow } from './university-research-review.helper';
import { currentGovernanceResource } from './panels/research-governance-read.helper';

const at = new Date('2026-12-23T12:00:00Z');
const context = universityTestContext(
  'tenant-one',
  'person-one',
  'admin',
  'school-one',
);
function fixture() {
  const base = {
    tenant_id: context.tenantId,
    organization_id: 'school-one',
    valid_from: new Date('2026-12-22T12:00:00Z'),
    valid_to: new Date('2027-01-01T12:00:00Z'),
  };
  const tables: Tables = {
    research_panel_members: [
      {
        ...base,
        id: 'panel-one',
        staff_id: 'staff-one',
        project_id: 'project-one',
      },
    ],
    research_capability_grants: [
      {
        ...base,
        id: 'capability-one',
        user_id: context.userId,
        capability: 'research.ethics.approve',
        revoked_at: null,
      },
    ],
    research_governance_decisions: [
      {
        ...base,
        id: 'appointment-one',
        action: 'appoint',
        resource_id: 'panel-one',
      },
      {
        ...base,
        id: 'issue-one',
        action: 'issue',
        resource_id: 'capability-one',
      },
    ],
  };
  const prisma = asPrisma(buildTertiaryPrisma(tables));
  const panel = () =>
    findLivePanelRow(
      prisma,
      context.tenantId,
      'school-one',
      'project-one',
      'staff-one',
    );
  const capability = () =>
    new UniversityResearchCapabilityService(prisma).holdsCapability(
      context,
      'research.ethics.approve',
      'school-one',
    );
  return { tables, base, prisma, panel, capability };
}
beforeEach(() => jest.useFakeTimers().setSystemTime(at));
afterEach(() => jest.useRealTimers());

it.each(['panel', 'capability'] as const)(
  '%s never treats an ungoverned legacy row as a new grant',
  async (kind) => {
    const f = fixture();
    f.tables.research_governance_decisions = [];
    expect(await f[kind]()).toBe(kind === 'panel' ? null : false);
  },
);
it.each(['panel', 'capability'] as const)(
  '%s rechecks terminal endings immediately and ignores sibling/foreign/future endings',
  async (kind) => {
    const f = fixture();
    expect(await f[kind]()).toEqual(
      kind === 'panel'
        ? {
            id: 'panel-one',
            ...f.base,
            staff_id: 'staff-one',
            project_id: 'project-one',
          }
        : true,
    );
    const ending = {
      ...f.base,
      id: 'ending-one',
      action: kind === 'panel' ? 'end' : 'revoke',
      resource_id: `${kind}-one`,
      valid_from: at,
    };
    for (const overrides of [
      { tenant_id: 'tenant-two' },
      { organization_id: 'school-two' },
      { valid_from: new Date('2026-12-24T12:00:00Z') },
    ]) {
      f.tables.research_governance_decisions.push({ ...ending, ...overrides });
      expect(Boolean(await f[kind]())).toBe(true);
    }
    f.tables.research_governance_decisions.push(ending);
    expect(await f[kind]()).toBe(kind === 'panel' ? null : false);
    jest.setSystemTime(new Date('2027-01-02T12:00:00Z'));
    expect(await f[kind]()).toBe(kind === 'panel' ? null : false);
  },
);
it('a newly appointed live panel is usable after an older panel ended; no legacy origin is fabricated', async () => {
  const f = fixture();
  f.tables.research_governance_decisions.push({
    ...f.base,
    id: 'end-one',
    action: 'end',
    resource_id: 'panel-one',
  });
  f.tables.research_panel_members.push({
    ...f.base,
    id: 'panel-two',
    staff_id: 'staff-one',
    project_id: 'project-one',
  });
  f.tables.research_governance_decisions.push({
    ...f.base,
    id: 'appoint-two',
    action: 'appoint',
    resource_id: 'panel-two',
  });
  expect(await f.panel()).toMatchObject({ id: 'panel-two' });
});
it('caps an incomplete panel scan and refuses missing resource scope before querying', async () => {
  const read = jest.fn().mockResolvedValue({ id: 'legacy-one' });
  const facts = jest.fn().mockResolvedValue(null);
  const prisma = asPrisma({
    research_panel_members: { findFirst: read },
    research_governance_decisions: { findFirst: facts },
  });
  expect(
    await findLivePanelRow(
      prisma,
      context.tenantId,
      'school-one',
      'project-one',
      'staff-one',
    ),
  ).toBeNull();
  expect(read).toHaveBeenCalledTimes(100);
  expect(
    await currentGovernanceResource(
      prisma,
      '',
      'school-one',
      'panel-one',
      'appoint',
      at,
    ),
  ).toBe(false);
  expect(
    await currentGovernanceResource(
      prisma,
      context.tenantId,
      '',
      'panel-one',
      'appoint',
      at,
    ),
  ).toBe(false);
  expect(
    await currentGovernanceResource(
      prisma,
      context.tenantId,
      'school-one',
      '',
      'appoint',
      at,
    ),
  ).toBe(false);
  expect(facts).toHaveBeenCalledTimes(100);
});
it('origin scope is tenant, school, resource and effective window, not a neighbouring grant', async () => {
  const f = fixture();
  for (const change of [
    { tenant_id: 'tenant-two' },
    { organization_id: 'school-two' },
    { resource_id: 'another' },
    { valid_from: new Date('2026-12-24T12:00:00Z') },
  ]) {
    const origin = {
      ...f.base,
      id: 'origin-one',
      action: 'issue',
      resource_id: 'capability-one',
      ...change,
    };
    f.tables.research_governance_decisions = [origin];
    expect(await f.capability()).toBe(false);
  }
});
