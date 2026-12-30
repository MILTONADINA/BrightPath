import {
  ALUMNI_DISPATCH_BATCH_MAX,
  enqueuePurposeMessage,
} from './alumni-consent-dispatch.helper';
import { resolveDispatchPrincipal } from './alumni-dispatch-worker-claim.helper';

/**
 * Explicit top-level `take` on the id-keyed alumni reads: the take equals the
 * number of requested/known ids (id is unique) so results are unchanged.
 */

const TENANT = '11111111-1111-4111-8111-111111111111';
const ORG = '22222222-2222-4222-8222-222222222222';
const USER = '33333333-3333-4333-8333-333333333333';
const A1 = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1';
const A2 = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2';
const A3 = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa3';
const NOW = new Date('2026-11-18T10:00:00Z');

type Args = { where: Record<string, any>; take?: number };

function enqueueDeps(alumniIds: string[], consentedIds: string[]) {
  const alumniFindMany = jest.fn(async (a: Args) =>
    (a.where.id.in as string[])
      .filter((id) => alumniIds.includes(id))
      .map((id) => ({ id })),
  );
  const consentFindMany = jest.fn(async (a: Args) =>
    (a.where.alumni_id.in as string[])
      .filter((id) => consentedIds.includes(id))
      .map((id) => ({ id: `c-${id}`, alumni_id: id })),
  );
  const createMany = jest.fn(async (a: { data: unknown[] }) => ({
    count: a.data.length,
  }));
  const prisma = {
    alumni: { findMany: alumniFindMany },
    alumni_purpose_consents: { findMany: consentFindMany },
    $transaction: jest.fn(async (fn: (tx: unknown) => unknown) =>
      fn({ alumni_newsletter_dispatches: { createMany } }),
    ),
  };
  const deps = {
    prisma,
    audit: { logAwait: jest.fn(async () => undefined) },
    ports: { flagEnabled: jest.fn(async () => true) },
  };
  return { deps: deps as never, alumniFindMany, consentFindMany };
}

const input = (alumni_ids: string[]) => ({
  organization_id: ORG,
  purpose: 'REMINDER' as const,
  channel: 'EMAIL' as const,
  urgent: false,
  reference_id: 'ref-1',
  alumni_ids,
});

describe('enqueuePurposeMessage bounded reads', () => {
  it('takes alumni_ids.length for recipients and a guarded batch maximum for consents, results unchanged', async () => {
    // A3 is requested but unknown, so recipients.length (2) < alumni_ids.length (3).
    const { deps, alumniFindMany, consentFindMany } = enqueueDeps(
      [A1, A2],
      [A1],
    );
    const out = await enqueuePurposeMessage(
      deps,
      { tenantId: TENANT, userId: USER },
      input([A1, A2, A3]),
      NOW,
    );
    expect((alumniFindMany.mock.calls[0][0] as Args).take).toBe(3);
    const consentArgs = consentFindMany.mock.calls[0][0] as Args & {
      distinct: string[];
      orderBy: unknown;
    };
    expect(consentArgs.where.alumni_id.in).toEqual([A1, A2]);
    expect(consentArgs.take).toBe(ALUMNI_DISPATCH_BATCH_MAX + 1);
    expect(consentArgs.distinct).toEqual(['alumni_id']);
    expect(consentArgs.orderBy).toEqual([{ alumni_id: 'asc' }, { id: 'asc' }]);
    expect(out).toEqual({
      enqueued: 2,
      queued: 1,
      dropped_consent_missing: 1,
    });
  });

  it('all N recipients and consents come back when all are known', async () => {
    const { deps, alumniFindMany, consentFindMany } = enqueueDeps(
      [A1, A2, A3],
      [A1, A2, A3],
    );
    const out = await enqueuePurposeMessage(
      deps,
      { tenantId: TENANT, userId: USER },
      input([A1, A2, A3]),
      NOW,
    );
    expect((alumniFindMany.mock.calls[0][0] as Args).take).toBe(3);
    expect((consentFindMany.mock.calls[0][0] as Args).take).toBe(
      ALUMNI_DISPATCH_BATCH_MAX + 1,
    );
    expect(out).toEqual({ enqueued: 3, queued: 3, dropped_consent_missing: 0 });
  });

  it('empty alumni_ids: recipient read takes 0 and the consent read matches no recipient (nothing enqueued)', async () => {
    const { deps, alumniFindMany, consentFindMany } = enqueueDeps([], []);
    const out = await enqueuePurposeMessage(
      deps,
      { tenantId: TENANT, userId: USER },
      input([]),
      NOW,
    );
    expect((alumniFindMany.mock.calls[0][0] as Args).take).toBe(0);
    expect((consentFindMany.mock.calls[0][0] as Args).take).toBe(
      ALUMNI_DISPATCH_BATCH_MAX + 1,
    );
    expect(
      (consentFindMany.mock.calls[0][0] as Args).where.alumni_id.in,
    ).toEqual([]);
    expect(out).toEqual({ enqueued: 0, queued: 0, dropped_consent_missing: 0 });
  });
});

describe('resolveDispatchPrincipal newsletter read take', () => {
  function claimPrisma(
    rows: Array<{
      id: string;
      newsletter_id: string | null;
      emergency_authorized_by: string | null;
    }>,
  ) {
    const newsletters = jest.fn(async (a: Args) =>
      (a.where.id.in as string[]).map((id) => ({
        id,
        approved_by_user_id: USER,
      })),
    );
    const prisma = {
      alumni_newsletter_dispatches: { findMany: jest.fn(async () => rows) },
      alumni_newsletters: { findMany: newsletters },
    };
    return { prisma: prisma as never, newsletters };
  }

  it('takes the number of DISTINCT newsletter ids and attributes every row', async () => {
    const { prisma, newsletters } = claimPrisma([
      { id: 'd1', newsletter_id: 'n1', emergency_authorized_by: null },
      { id: 'd2', newsletter_id: 'n2', emergency_authorized_by: null },
      { id: 'd3', newsletter_id: 'n1', emergency_authorized_by: null },
      { id: 'd4', newsletter_id: 'n3', emergency_authorized_by: null },
    ]);
    const out = await resolveDispatchPrincipal(prisma, {
      tenantId: TENANT,
      organizationId: ORG,
    });
    const args = newsletters.mock.calls[0][0] as Args;
    expect(args.where.id.in).toEqual(['n1', 'n2', 'n3']);
    expect(args.take).toBe(3);
    expect(out).toEqual({ kind: 'ready', approverUserId: USER, count: 4 });
  });

  it('with no newsletter ids the newsletter read is skipped (no take 0 query)', async () => {
    const { prisma, newsletters } = claimPrisma([
      { id: 'd1', newsletter_id: null, emergency_authorized_by: USER },
    ]);
    const out = await resolveDispatchPrincipal(prisma, {
      tenantId: TENANT,
      organizationId: ORG,
    });
    expect(newsletters).not.toHaveBeenCalled();
    expect(out).toEqual({ kind: 'ready', approverUserId: USER, count: 1 });
  });
});
