/**
 * Feature 30 FR-060 / AS-R4-AC1: what the tenant owner reads of the lifecycle
 * timeline, over the real controller and timeline service.
 */
import { LifecycleTimelineController } from './lifecycle-timeline.controller';
import { LifecycleTimelineService } from './lifecycle-timeline.service';
import {
  built,
  callerRequest,
  grantingAuthority,
} from '../auth/role-grants/authority-source.di.spec-helper';
import { PrismaService } from '../prisma/prisma.service';

const TENANT = '11111111-1111-4111-8111-111111111111';
const OWNER = '22222222-2222-4222-8222-222222222222';
const OPERATOR = '33333333-3333-4333-8333-333333333333';
const NOTE = 'investigator note about this tenant';

const row = (n: number, more: Record<string, unknown>) => ({
  id: `aaaaaaaa-aaaa-4aaa-8aaa-00000000000${n}`,
  tenant_id: TENANT,
  created_at: new Date(Date.UTC(2026, 10, n)),
  restriction_id: 'r1',
  suspension_id: 's1',
  cancellation_id: 'c1',
  offer_id: 'o1',
  transition: 'restrict',
  fact: 'requested',
  state: 'active',
  effective_at: null,
  activated_at: null,
  starts_at: null,
  actor_id: null,
  activated_by: null,
  started_by: null,
  reason: null,
  ...more,
});

function timeline() {
  const source = (...rows: unknown[]) => ({
    findMany: () => Promise.resolve(rows),
  });
  return built(LifecycleTimelineService, {
    provide: PrismaService,
    useValue: {
      tenants: { findUnique: () => Promise.resolve({ id: TENANT }) },
      tenant_restriction_events: source(
        row(1, { actor_id: OPERATOR, reason: NOTE }),
      ),
      entitlement_suspension_events: source(
        row(2, { actor_id: OPERATOR, reason: NOTE }),
        // A reason with no recorded actor is not the reader's own either.
        row(3, { actor_id: null, reason: NOTE }),
      ),
      tenant_cancellation_events: source(
        row(4, { actor_id: OWNER }),
        row(5, { actor_id: OPERATOR }),
      ),
      tenant_subscription_terms: source(row(6, { activated_by: OPERATOR })),
      tenant_trials: source(row(7, { started_by: OPERATOR })),
    },
  });
}

async function asOwner() {
  const controller = new LifecycleTimelineController(
    grantingAuthority(),
    await timeline(),
  );
  const req = callerRequest({ sub: OWNER, tenant_id: TENANT });
  return controller.list(TENANT, {}, req);
}

describe('AS-R4-AC1 lifecycle timeline', () => {
  it("gives the owner no other actor's id and no operator reason", async () => {
    const page = await asOwner();
    expect(page.items).toHaveLength(7);
    expect(JSON.stringify(page)).not.toContain(OPERATOR);
    expect(JSON.stringify(page)).not.toContain(NOTE);
    expect(page.items.map((item) => item.reason)).toEqual(
      new Array(7).fill(null),
    );
    expect(page.items.map((item) => item.actor_id).filter(Boolean)).toEqual([
      OWNER,
    ]);
    // The facts themselves stay.
    expect(page.items.map((item) => item.source)).toContain('suspension');
  });

  it('keeps actor and reason in the record an operator reads', async () => {
    const page = await (await timeline()).page(TENANT, 25);
    const by = (source: string) =>
      page.items.filter((item) => item.source === source);
    expect(by('restriction')[0]).toMatchObject({
      actor_id: OPERATOR,
      reason: NOTE,
    });
    expect(by('trial')[0].actor_id).toBe(OPERATOR);
    expect(by('subscription_terms')[0].actor_id).toBe(OPERATOR);
  });
});
