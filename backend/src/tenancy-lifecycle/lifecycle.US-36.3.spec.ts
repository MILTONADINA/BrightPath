/**
 * Feature 36 US-36.3 "Restrict, suspend, cancel and delete without confusing
 * them": GET /platform/tenants/:id/lifecycle is a keyset-paged (<= 100)
 * timeline of control-plane facts that keeps each transition kind distinct,
 * tenant-predicated on every source, grant-checked deny-by-default.
 */
import { ErrorCode } from '../common/errors/error-codes';
import {
  LIFECYCLE_TIMELINE_MAX,
  LifecycleTimelineService,
  decodeTimelineCursor,
} from './lifecycle-timeline.service';
import {
  DenyAllTenancyLifecycleGrants,
  TenancyLifecycleAuthority,
  UnverifiedTenancyLifecycleStepUp,
} from './tenancy-lifecycle-authority.port';

const TENANT = '11111111-1111-4111-8111-111111111111';
const uuid = (n: number) =>
  `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const at = (m: number) => new Date(Date.UTC(2026, 10, 12, 12, m));

function source(rows: any[]) {
  return {
    findMany: jest.fn(({ where, take }) => {
      expect(where.tenant_id).toBe(TENANT);
      let out = rows.filter((r) => r.tenant_id === where.tenant_id);
      if (where.OR) {
        const [lt, eq] = where.OR;
        out = out.filter(
          (r) =>
            r.created_at < lt.created_at.lt ||
            (r.created_at.getTime() === eq.created_at.getTime() &&
              r.id < eq.id.lt),
        );
      }
      out.sort((a, b) => b.created_at - a.created_at || (a.id < b.id ? 1 : -1));
      return Promise.resolve(out.slice(0, take));
    }),
  };
}

function makePrisma() {
  const base = { tenant_id: TENANT };
  return {
    tenants: {
      findUnique: jest.fn(({ where }) =>
        Promise.resolve(where.id === TENANT ? { id: TENANT } : null),
      ),
    },
    tenant_restriction_events: source([
      {
        ...base,
        id: uuid(1),
        restriction_id: uuid(90),
        transition: 'restrict',
        created_at: at(1),
        effective_at: at(1),
        actor_id: uuid(80),
        reason: 'r',
      },
      {
        ...base,
        id: uuid(5),
        restriction_id: uuid(90),
        transition: 'lift',
        created_at: at(5),
        effective_at: at(5),
        actor_id: uuid(80),
        reason: 'l',
      },
    ]),
    entitlement_suspension_events: source([
      {
        ...base,
        id: uuid(2),
        suspension_id: uuid(91),
        transition: 'suspend',
        created_at: at(2),
        effective_at: at(2),
        actor_id: uuid(80),
        reason: 's',
      },
    ]),
    tenant_cancellation_events: source([
      {
        ...base,
        id: uuid(3),
        cancellation_id: uuid(92),
        fact: 'requested',
        created_at: at(3),
        actor_id: uuid(80),
      },
      {
        ...base,
        id: uuid(4),
        cancellation_id: uuid(92),
        fact: 'billing_stop_pending',
        created_at: at(4),
        actor_id: uuid(80),
      },
    ]),
    tenant_subscription_terms: source([
      {
        ...base,
        id: uuid(6),
        offer_id: uuid(93),
        state: 'active',
        created_at: at(0),
        activated_at: at(0),
        activated_by: uuid(80),
      },
    ]),
    tenant_trials: source([
      {
        tenant_id: uuid(99),
        id: uuid(7),
        offer_id: uuid(94),
        state: 'active',
        created_at: at(9),
        starts_at: at(9),
        started_by: uuid(80),
      },
    ]),
  } as any;
}

describe('US-36.3 lifecycle timeline', () => {
  it('lists restrict, suspend and cancel facts as distinct kinds, newest first, tenant-predicated', async () => {
    const page = await new LifecycleTimelineService(makePrisma()).page(
      TENANT,
      25,
    );
    expect(page.items.map((i) => `${i.source}:${i.transition}`)).toEqual([
      'restriction:lift',
      'cancellation:billing_stop_pending',
      'cancellation:requested',
      'suspension:suspend',
      'restriction:restrict',
      'subscription_terms:active',
    ]);
    expect(page.next_cursor).toBeNull();
    expect(page.items.some((i) => i.source === 'trial')).toBe(false);
  });

  it('keyset pages without gaps or duplicates', async () => {
    const svc = new LifecycleTimelineService(makePrisma());
    const seen: string[] = [];
    let cursor: string | undefined;
    do {
      const page = await svc.page(TENANT, 2, cursor);
      expect(page.items.length).toBeLessThanOrEqual(2);
      seen.push(...page.items.map((i) => i.id));
      cursor = page.next_cursor ?? undefined;
    } while (cursor);
    expect(seen).toHaveLength(6);
    expect(new Set(seen).size).toBe(6);
  });

  it('caps the page at 100 and rejects a forged cursor', async () => {
    const prisma = makePrisma();
    await new LifecycleTimelineService(prisma).page(TENANT, 10_000);
    expect(
      prisma.tenant_restriction_events.findMany.mock.calls[0][0].take,
    ).toBe(LIFECYCLE_TIMELINE_MAX + 1);
    expect(() => decodeTimelineCursor('not-a-cursor')).toThrow(
      expect.objectContaining({ code: ErrorCode.VALIDATION_FIELD_INVALID }),
    );
  });

  it('an unknown tenant is a 404', async () => {
    await expect(
      new LifecycleTimelineService(makePrisma()).page(uuid(77), 25),
    ).rejects.toMatchObject({ code: ErrorCode.TENANT_NOT_FOUND });
  });

  it('the read is deny-by-default until a grant source answers', async () => {
    const authority = new TenancyLifecycleAuthority(
      new DenyAllTenancyLifecycleGrants(),
      new UnverifiedTenancyLifecycleStepUp(),
    );
    await expect(
      authority.assertGranted(uuid(80), 'tenant.lifecycle.read'),
    ).rejects.toMatchObject({
      code: ErrorCode.LIFECYCLE_OPERATION_NOT_GRANTED,
    });
  });
});
