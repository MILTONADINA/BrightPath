/**
 * Feature 77 FR-031: a recorded ending or revocation stops the authority on the
 * next request, whatever effective date the request named.
 */
import { Test } from '@nestjs/testing';
import { PrismaService } from '../../prisma/prisma.service';
import { findLivePanelRow } from '../university-research-review.helper';
import { UniversityResearchCapabilityService } from '../university-research-capability.service';
import { currentGovernanceResource } from './research-governance-read.helper';

const SCOPE = { tenant_id: 'tenant-1', organization_id: 'school-1' };
const NOW = new Date('2030-01-01T00:00:00Z');
const LATER = new Date('2030-03-01T00:00:00Z');
const END = new Date('2031-01-01T00:00:00Z');

type Row = Record<string, unknown>;

/** The fake honours the predicate it is given, so a date filter still bites. */
function matches(row: Row, where: Row): boolean {
  return Object.entries(where).every(([key, expected]) => {
    const value = row[key];
    if (expected === null || typeof expected !== 'object') {
      return value === expected;
    }
    const clause = expected as { in?: unknown[]; lte?: Date; gt?: Date };
    if (clause.in) return clause.in.includes(value);
    if (clause.lte) return (value as Date) <= clause.lte;
    if (clause.gt) return (value as Date) > clause.gt;
    return false;
  });
}

function ledger(rows: Row[]) {
  return {
    findFirst: jest.fn(({ where }: { where: Row }) =>
      Promise.resolve(rows.find((row) => matches(row, where)) ?? null),
    ),
  };
}

const origin = (action: string, resource: string): Row => ({
  ...SCOPE,
  id: `${action}-${resource}`,
  action,
  resource_id: resource,
  valid_from: new Date('2029-01-01T00:00:00Z'),
  valid_to: END,
});
const ending = (action: string, resource: string): Row => ({
  ...origin(action, resource),
  valid_from: LATER,
});

beforeEach(() => jest.useFakeTimers().setSystemTime(NOW));
afterEach(() => jest.useRealTimers());

it('closes a panel seat as soon as its ending is recorded', async () => {
  const prisma = {
    research_panel_members: {
      findFirst: jest
        .fn()
        .mockResolvedValueOnce({ id: 'seat-1' })
        .mockResolvedValue(null),
    },
    research_governance_decisions: ledger([ending('end', 'seat-1')]),
  };
  const module = await Test.createTestingModule({
    providers: [{ provide: PrismaService, useValue: prisma }],
  }).compile();
  await expect(
    findLivePanelRow(
      module.get(PrismaService),
      'tenant-1',
      'school-1',
      'project-1',
      'staff-1',
    ),
  ).resolves.toBeNull();
});

it('refuses a capability as soon as its revocation is recorded', async () => {
  const prisma = {
    research_capability_grants: {
      findMany: jest.fn().mockResolvedValue([
        {
          ...SCOPE,
          id: 'grant-1',
          capability: 'research.ethics.approve',
          valid_from: new Date('2029-01-01T00:00:00Z'),
          valid_to: END,
          revoked_at: null,
        },
      ]),
    },
    research_governance_decisions: ledger([ending('revoke', 'grant-1')]),
  };
  const module = await Test.createTestingModule({
    providers: [
      UniversityResearchCapabilityService,
      { provide: PrismaService, useValue: prisma },
    ],
  }).compile();
  await expect(
    module.get(UniversityResearchCapabilityService).holdsCapability(
      {
        tenantId: 'tenant-1',
        userId: 'person-1',
        roleRows: [],
        organizationScope: {
          tenantWide: false,
          organizationIds: ['school-1'],
        },
      },
      'research.ethics.approve',
      'school-1',
    ),
  ).resolves.toBe(false);
});

it.each([
  ['appoint', 'end'],
  ['issue', 'revoke'],
] as const)(
  'no longer reads a %s as current once its %s is recorded',
  async (action, end) => {
    const db = {
      research_governance_decisions: ledger([
        origin(action, 'resource-1'),
        ending(end, 'resource-1'),
      ]),
    };
    const module = await Test.createTestingModule({
      providers: [{ provide: PrismaService, useValue: db }],
    }).compile();
    await expect(
      currentGovernanceResource(
        module.get(PrismaService),
        'tenant-1',
        'school-1',
        'resource-1',
        action,
        NOW,
      ),
    ).resolves.toBe(false);
  },
);
