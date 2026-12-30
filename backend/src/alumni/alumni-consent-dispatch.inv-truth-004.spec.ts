import { ErrorCode } from '../common/errors';
import {
  ALUMNI_DISPATCH_BATCH_MAX,
  enqueuePurposeMessage,
} from './alumni-consent-dispatch.helper';

/**
 * INV-TRUTH-004: the US-47.4 enqueue tallies (queued / dropped_consent_missing)
 * describe every requested recipient, never a prefix of a capped read, and a
 * consent read that could be incomplete refuses instead of tallying.
 */

const TENANT = '11111111-1111-4111-8111-111111111111';
const ORG = '22222222-2222-4222-8222-222222222222';
const USER = '33333333-3333-4333-8333-333333333333';
const NOW = new Date('2026-11-18T10:00:00Z');

type Args = { where: Record<string, { in: string[] }>; take: number };

const id = (n: number) =>
  `aaaaaaaa-aaaa-4aaa-8aaa-${String(n).padStart(12, '0')}`;

/** A Prisma double that honours `take`, as the database does. */
function deps(known: string[], consented: string[], extraConsents = 0) {
  const createMany = jest.fn(async (a: { data: unknown[] }) => ({
    count: a.data.length,
  }));
  const prisma = {
    alumni: {
      findMany: jest.fn(async (a: Args) =>
        a.where.id.in
          .filter((x) => known.includes(x))
          .map((x) => ({ id: x }))
          .slice(0, a.take),
      ),
    },
    alumni_purpose_consents: {
      findMany: jest.fn(async (a: Args) =>
        [
          ...a.where.alumni_id.in
            .filter((x) => consented.includes(x))
            .map((x) => ({ id: `c-${x}`, alumni_id: x })),
          ...Array.from({ length: extraConsents }, (_, n) => ({
            id: `extra-${n}`,
            alumni_id: `extra-${n}`,
          })),
        ].slice(0, a.take),
      ),
    },
    $transaction: jest.fn(async (fn: (tx: unknown) => unknown) =>
      fn({ alumni_newsletter_dispatches: { createMany } }),
    ),
  };
  return {
    createMany,
    deps: {
      prisma,
      audit: { logAwait: jest.fn(async () => undefined) },
      ports: { flagEnabled: jest.fn(async () => true) },
    } as never,
  };
}

const input = (alumni_ids: string[]) => ({
  organization_id: ORG,
  purpose: 'REMINDER' as const,
  channel: 'EMAIL' as const,
  urgent: false,
  reference_id: 'ref-1',
  alumni_ids,
});

describe('US-47.4 enqueue tallies are complete (INV-TRUTH-004)', () => {
  it('US-47.4 tallies every recipient of a full batch: queued plus dropped_consent_missing equals the batch', async () => {
    const ids = Array.from({ length: ALUMNI_DISPATCH_BATCH_MAX }, (_, n) =>
      id(n),
    );
    const consented = ids.filter((_, n) => n % 5 !== 0);
    const { deps: d, createMany } = deps(ids, consented);
    const out = await enqueuePurposeMessage(
      d,
      { tenantId: TENANT, userId: USER },
      input(ids),
      NOW,
    );
    expect(out).toEqual({
      enqueued: ALUMNI_DISPATCH_BATCH_MAX,
      queued: consented.length,
      dropped_consent_missing: ALUMNI_DISPATCH_BATCH_MAX - consented.length,
    });
    expect(createMany.mock.calls[0][0].data).toHaveLength(
      ALUMNI_DISPATCH_BATCH_MAX,
    );
  });

  it('US-47.4 refuses with ALUMNI.AGGREGATE.INCOMPLETE when the consent read reaches its cap, and enqueues nothing', async () => {
    const ids = Array.from({ length: ALUMNI_DISPATCH_BATCH_MAX }, (_, n) =>
      id(n),
    );
    const { deps: d, createMany } = deps(ids, ids, 1);
    await expect(
      enqueuePurposeMessage(
        d,
        { tenantId: TENANT, userId: USER },
        input(ids),
        NOW,
      ),
    ).rejects.toMatchObject({ code: ErrorCode.ALUMNI_AGGREGATE_INCOMPLETE });
    expect(createMany).not.toHaveBeenCalled();
  });
});
