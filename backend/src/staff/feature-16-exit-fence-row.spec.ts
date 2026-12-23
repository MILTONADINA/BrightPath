/**
 * Feature 16 FR-008 (BP-EMPLOYMENT-EXIT-CUSTODY-001), CTO ruling 2026-12-18:
 * a recorded exit fences every access of the leaver by default.
 *
 * The fence itself (grants, sessions and memberships ended in one serializable
 * transaction at the boundary, the profile archived and the identity banned on
 * the last grant) is proven by fr-013-scheduled-exit.spec.ts and
 * staff-offboarding.helper.spec.ts. This row proves the link rebuilt from
 * draft #889: the trigger that a recorded exit transition calls hands the
 * offboarding fence the exact tenant, school scope, intent and boundary.
 */
import { Test } from '@nestjs/testing';
import {
  EmploymentExitFenceTrigger,
  exitInstantFor,
} from './employment-exit-fence.helper';
import { EmploymentRelationshipsExitService } from './employment-relationships-exit.service';
import { scheduleStaffExit } from './staff-offboarding.helper';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';

jest.mock('./staff-offboarding.helper', () => ({
  scheduleStaffExit: jest.fn(),
}));
const schedule = jest.mocked(scheduleStaffExit);

const TENANT = '11111111-1111-4111-8111-111111111111';
const OTHER_TENANT = '11111111-1111-4111-8111-1111111111ff';
const ORG = '22222222-2222-4222-8222-222222222222';
const SIBLING_ORG = '22222222-2222-4222-8222-2222222222ff';
const STAFF = '33333333-3333-4333-8333-333333333333';
const ACTOR = '44444444-4444-4444-8444-444444444444';
const LEAVER = '77777777-7777-4777-8777-777777777777';
const INTENT = '66666666-6666-4666-8666-666666666666';
const TENANT_SCOPE: ActorOrganizationScope = {
  tenantWide: true,
  organizationIds: [],
};
const NOW = new Date('2026-12-18T09:15:00.000Z');

interface StaffRow {
  id: string;
  tenant_id: string;
  organization_id: string;
  user_id: string | null;
  deleted_at: null;
}

/** Every organization_id constraint anywhere in the where (AND-composed). */
function organizationConstraints(
  node: unknown,
  out: unknown[] = [],
): unknown[] {
  if (Array.isArray(node)) node.forEach((n) => organizationConstraints(n, out));
  else if (node && typeof node === 'object') {
    for (const [k, v] of Object.entries(node)) {
      if (k === 'organization_id') out.push(v);
      else organizationConstraints(v, out);
    }
  }
  return out;
}

/** Evaluates the predicates the trigger passes, so a dropped scope fails. */
function staffMatches(row: StaffRow, where: Record<string, unknown>): boolean {
  if (where.id !== row.id || where.tenant_id !== row.tenant_id) return false;
  if (where.deleted_at !== null) return false;
  return organizationConstraints(where).every((c) =>
    typeof c === 'string'
      ? c === row.organization_id
      : Array.isArray((c as { in?: unknown }).in) &&
        (c as { in: string[] }).in.includes(row.organization_id),
  );
}

async function build(rows: StaffRow[]) {
  const findFirst = jest.fn(
    async ({ where }: { where: Record<string, unknown> }) => {
      const row = rows.find((r) => staffMatches(r, where));
      return row ? { user_id: row.user_id } : null;
    },
  );
  const prisma = {
    staff: { findFirst },
    hr_exit_transitions: { findFirst: jest.fn().mockResolvedValue(null) },
  };
  const supabase = { auth: { admin: {} } };
  const exitService = { schedule: jest.fn() };
  const mod = await Test.createTestingModule({
    providers: [
      EmploymentExitFenceTrigger,
      { provide: PrismaService, useValue: prisma },
      { provide: 'SUPABASE_CLIENT', useValue: supabase },
      { provide: EmploymentRelationshipsExitService, useValue: exitService },
    ],
  }).compile();
  return {
    trigger: mod.get(EmploymentExitFenceTrigger),
    prisma,
    supabase,
    exitService,
    findFirst,
  };
}

const row = (over: Partial<StaffRow> = {}): StaffRow => ({
  id: STAFF,
  tenant_id: TENANT,
  organization_id: ORG,
  user_id: LEAVER,
  deleted_at: null,
  ...over,
});

const input = (over: Record<string, unknown> = {}) => ({
  tenantId: TENANT,
  actorUserId: ACTOR,
  staffId: STAFF,
  scope: TENANT_SCOPE,
  intentId: INTENT,
  transitionType: 'resignation',
  effectiveDate: '2026-12-18',
  ...over,
});

describe('feature 16 exit fence row (FR-008)', () => {
  beforeEach(() => {
    schedule.mockReset();
    schedule.mockResolvedValue({
      transition_id: 'exit-1',
      employment_id: 'emp-1',
      staff_id: STAFF,
      state: 'effected',
      effective_at: NOW.toISOString(),
      fenced: true,
    });
  });

  it('feature 16 BP-EMPLOYMENT-EXIT-CUSTODY-001 FR-008: an exit effective today or earlier fences the leaver now through the offboarding fence, with this tenant, the actor scope and the same intent', async () => {
    const w = await build([row()]);
    await w.trigger.fromTransition(input(), NOW);
    expect(schedule).toHaveBeenCalledTimes(1);
    const [deps, args] = schedule.mock.calls[0];
    expect(deps).toEqual({
      prisma: w.prisma,
      supabase: w.supabase,
      exitService: w.exitService,
    });
    expect(args).toEqual({
      tenantId: TENANT,
      actorUserId: ACTOR,
      staffId: STAFF,
      scope: TENANT_SCOPE,
      request: {
        intentId: INTENT,
        effectiveAt: NOW.toISOString(),
        reason: 'employment_transition.resignation',
      },
      now: NOW,
    });

    schedule.mockClear();
    await w.trigger.fromTransition(input({ effectiveDate: '2026-01-31' }), NOW);
    expect(schedule.mock.calls[0][1].request.effectiveAt).toBe(
      NOW.toISOString(),
    );
  });

  it('feature 16 FR-008: a future exit is scheduled at the start of its date (UTC), never fenced early', async () => {
    const w = await build([row()]);
    await w.trigger.fromTransition(
      input({ effectiveDate: '2027-01-31', transitionType: 'retirement' }),
      NOW,
    );
    expect(schedule.mock.calls[0][1].request).toEqual({
      intentId: INTENT,
      effectiveAt: '2027-01-31T00:00:00.000Z',
      reason: 'employment_transition.retirement',
    });
    expect(exitInstantFor('2027-01-31', NOW).toISOString()).toBe(
      '2027-01-31T00:00:00.000Z',
    );
    expect(exitInstantFor('2026-12-18', NOW)).toBe(NOW);
  });

  it('feature 16 FR-008: a staff row with no login has nothing to fence', async () => {
    const w = await build([row({ user_id: null })]);
    await expect(w.trigger.fromTransition(input(), NOW)).resolves.toBeNull();
    expect(schedule).not.toHaveBeenCalled();
  });

  it('feature 16 FR-008 INV-TENANCY: the leaver lookup is predicated on the tenant and the actor school scope, so another tenant or a sibling school resolves nothing to fence', async () => {
    const otherTenant = await build([row({ tenant_id: OTHER_TENANT })]);
    await expect(
      otherTenant.trigger.fromTransition(input(), NOW),
    ).resolves.toBeNull();

    const sibling = await build([row({ organization_id: SIBLING_ORG })]);
    await expect(
      sibling.trigger.fromTransition(
        input({ scope: { tenantWide: false, organizationIds: [ORG] } }),
        NOW,
      ),
    ).resolves.toBeNull();
    expect(schedule).not.toHaveBeenCalled();
    expect(JSON.stringify(sibling.findFirst.mock.calls[0][0].where)).toContain(
      ORG,
    );
  });

  it('feature 16 FR-008: a fence refusal propagates instead of reporting the exit as fenced', async () => {
    schedule.mockRejectedValueOnce(new Error('EXIT_EMPLOYMENT_REQUIRED'));
    const w = await build([row()]);
    await expect(w.trigger.fromTransition(input(), NOW)).rejects.toThrow(
      'EXIT_EMPLOYMENT_REQUIRED',
    );
  });
});
