import { ErrorCode } from '../common/errors/error-codes';
import type { AlumniEventOpsPorts } from './alumni-event-ops.ports';
import {
  dispatchEventInvitations,
  queueEventInvitations,
} from './alumni-event-invitation-dispatch.helper';
import { requestDigest } from './alumni-onboarding-events-contribution.helper';

const T = '11111111-1111-4111-8111-111111111111';
const ORG = '22222222-2222-4222-8222-222222222222';
const EVENT = '33333333-3333-4333-8333-333333333333';
const RULE = '44444444-4444-4444-8444-444444444444';
const VERSION_ID = '55555555-5555-4555-8555-555555555555';
const NOW = new Date('2026-11-12T09:00:00Z');
const body = { intent_id: 'intent-1', publication_id: 'pub-1' };
const actor = (caps: string[] = ['alumni.event.publish']) =>
  ({
    tenantId: T,
    organizationId: ORG,
    userId: 'u-1',
    capabilities: new Set(caps),
  }) as never;

const codeOf = async (promise: Promise<unknown>) => {
  try {
    await promise;
  } catch (error) {
    return (error as { getResponse(): { code: string } }).getResponse().code;
  }
  throw new Error('expected a refusal');
};

function setup(overrides: Partial<AlumniEventOpsPorts> = {}) {
  const publication = {
    id: 'pub-1',
    event_id: EVENT,
    event_version: 3,
    event_version_id: VERSION_ID,
    audience_rule_version_id: RULE,
    state: 'PUBLISHED',
  };
  const prisma = {
    alumni_event_publications: {
      findFirst: jest.fn().mockResolvedValue(publication),
    },
    alumni_event_invitations: {
      findMany: jest
        .fn()
        .mockResolvedValue([{ id: 'inv-1', recipient_profile_id: 'r-1' }]),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      count: jest.fn().mockResolvedValue(0),
    },
    idempotency_keys: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn().mockResolvedValue({}),
      deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    $transaction: jest.fn(),
  };
  prisma.$transaction.mockImplementation(
    async (fn: (tx: typeof prisma) => unknown) => fn(prisma),
  );
  const audit = { logAwait: jest.fn().mockResolvedValue(undefined) };
  const ports = {
    eventVersion: jest.fn().mockResolvedValue({
      id: VERSION_ID,
      version: 3,
      audienceRuleVersionId: RULE,
      providerSessionRef: null,
    }),
    deriveAudience: jest.fn().mockResolvedValue(['r-1']),
    providerAdmitted: jest.fn().mockReturnValue(true),
    communicationConsent: jest.fn().mockResolvedValue({ receiptId: 'rc-1' }),
    deliver: jest.fn().mockResolvedValue('SENT'),
    ...overrides,
  } as unknown as AlumniEventOpsPorts;
  const run = (caps?: string[]) =>
    dispatchEventInvitations(
      { prisma, audit } as never,
      ports,
      actor(caps),
      EVENT,
      body,
      NOW,
    );
  return { prisma, audit, ports, run, publication };
}

describe('dispatchEventInvitations refusals', () => {
  it('refuses a missing capability before any domain read', async () => {
    const s = setup();
    expect(await codeOf(s.run([]))).toBe(ErrorCode.ALUMNI_CAPABILITY_MISSING);
    expect(s.prisma.alumni_event_publications.findFirst).not.toHaveBeenCalled();
  });

  it('scopes the publication lookup to tenant, organization and event; unknown is not found', async () => {
    const s = setup();
    s.prisma.alumni_event_publications.findFirst.mockResolvedValue(null);
    await expect(s.run()).rejects.toMatchObject({ status: 404 });
    expect(s.prisma.alumni_event_publications.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          tenant_id: T,
          organization_id: ORG,
          id: 'pub-1',
          event_id: EVENT,
        },
      }),
    );
  });

  it('refuses a publication that is no longer PUBLISHED', async () => {
    const s = setup();
    s.prisma.alumni_event_publications.findFirst.mockResolvedValue({
      ...s.publication,
      state: 'WITHDRAWN',
    });
    expect(await codeOf(s.run())).toBe(ErrorCode.ALUMNI_VERSION_STALE);
  });

  it.each([
    ['missing version', null],
    [
      'different version id',
      { id: 'x', version: 3, audienceRuleVersionId: RULE },
    ],
    [
      'different version number',
      { id: VERSION_ID, version: 4, audienceRuleVersionId: RULE },
    ],
    [
      'different audience rule',
      { id: VERSION_ID, version: 3, audienceRuleVersionId: 'other' },
    ],
  ])('refuses a stale event version: %s', async (_n, version) => {
    const s = setup({
      eventVersion: jest.fn().mockResolvedValue(version),
    } as never);
    expect(await codeOf(s.run())).toBe(ErrorCode.ALUMNI_VERSION_STALE);
    expect(s.prisma.idempotency_keys.create).not.toHaveBeenCalled();
  });

  it('refuses an unadmitted provider session and an underivable audience', async () => {
    const unadmitted = setup({
      eventVersion: jest
        .fn()
        .mockResolvedValue({
          id: VERSION_ID,
          version: 3,
          audienceRuleVersionId: RULE,
          providerSessionRef: 'zoom',
        }),
      providerAdmitted: jest.fn().mockReturnValue(false),
    } as never);
    expect(await codeOf(unadmitted.run())).toBe(
      ErrorCode.ALUMNI_PROVIDER_UNADMITTED,
    );
    const underivable = setup({
      deriveAudience: jest.fn().mockResolvedValue(null),
    } as never);
    expect(await codeOf(underivable.run())).toBe(
      ErrorCode.ALUMNI_EVENT_PUBLICATION_INVALID,
    );
    expect(underivable.ports.deliver).not.toHaveBeenCalled();
  });
});

describe('dispatchEventInvitations intent handling', () => {
  const digest = requestDigest({
    organization_id: ORG,
    event_id: EVENT,
    publication_id: 'pub-1',
    dispatched_by: 'u-1',
  });

  it('replays a reserved identical intent without delivering and refuses a different request', async () => {
    const s = setup();
    s.prisma.idempotency_keys.findFirst.mockResolvedValue({
      response: { requestDigest: digest },
    });
    await s.run();
    expect(s.ports.deliver).not.toHaveBeenCalled();
    s.prisma.idempotency_keys.findFirst.mockResolvedValue({ response: null });
    expect(await codeOf(s.run())).toBe(ErrorCode.ALUMNI_INTENT_REUSED);
  });

  it('a concurrent loser of the reservation replays the same request and is refused otherwise', async () => {
    const s = setup();
    s.prisma.idempotency_keys.create.mockRejectedValue({ code: 'P2002' });
    s.prisma.idempotency_keys.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ response: { requestDigest: digest } });
    await s.run();
    expect(s.ports.deliver).not.toHaveBeenCalled();
    s.prisma.idempotency_keys.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ response: { requestDigest: 'other' } });
    expect(await codeOf(s.run())).toBe(ErrorCode.ALUMNI_INTENT_REUSED);
  });

  it('rethrows a non-unique reservation failure', async () => {
    const s = setup();
    s.prisma.idempotency_keys.create.mockRejectedValue(new Error('db down'));
    await expect(s.run()).rejects.toThrow('db down');
  });
});

describe('dispatchEventInvitations delivery', () => {
  it('settles FAILED when the adapter reports failure, carrying the consent receipt', async () => {
    const s = setup({
      deliver: jest.fn().mockResolvedValue('FAILED'),
    } as never);
    await s.run();
    expect(s.prisma.alumni_event_invitations.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          tenant_id: T,
          organization_id: ORG,
          publication_id: 'pub-1',
          id: 'inv-1',
          state: 'QUEUED',
        },
        data: expect.objectContaining({
          state: 'FAILED',
          consent_receipt_id: 'rc-1',
        }),
      }),
    );
  });

  it('denies a recipient outside the re-derived audience and one who withdrew consent, without delivering', async () => {
    const s = setup({
      deriveAudience: jest.fn().mockResolvedValue([]),
      communicationConsent: jest.fn().mockResolvedValue({ receiptId: 'rc' }),
    } as never);
    await s.run();
    expect(s.ports.deliver).not.toHaveBeenCalled();
    expect(
      s.prisma.alumni_event_invitations.updateMany.mock.calls[0][0].data,
    ).toMatchObject({ state: 'DENIED', consent_receipt_id: null });
    const withdrawn = setup({
      communicationConsent: jest.fn().mockResolvedValue(null),
    } as never);
    await withdrawn.run();
    expect(withdrawn.ports.deliver).not.toHaveBeenCalled();
  });

  it('does not count an invitation another dispatcher already settled (no audit row)', async () => {
    const s = setup();
    s.prisma.alumni_event_invitations.updateMany.mockResolvedValue({
      count: 0,
    });
    await s.run();
    expect(s.audit.logAwait).not.toHaveBeenCalled();
  });

  it('releases the intent when the adapter refuses before any effect, and keeps it after an effect', async () => {
    const refusal = Object.assign(new Error('unadmitted'), {
      code: ErrorCode.ALUMNI_PROVIDER_UNADMITTED,
    });
    const fresh = setup({
      deliver: jest.fn().mockRejectedValue(refusal),
    } as never);
    expect(await codeOf(fresh.run())).toBe(
      ErrorCode.ALUMNI_PROVIDER_UNADMITTED,
    );
    expect(fresh.prisma.idempotency_keys.deleteMany).toHaveBeenCalledTimes(1);

    const partial = setup({
      deriveAudience: jest.fn().mockResolvedValue(['r-2']),
      deliver: jest.fn().mockRejectedValue(refusal),
    } as never);
    partial.prisma.alumni_event_invitations.findMany.mockResolvedValue([
      { id: 'inv-1', recipient_profile_id: 'r-1' },
      { id: 'inv-2', recipient_profile_id: 'r-2' },
    ]);
    expect(await codeOf(partial.run())).toBe(
      ErrorCode.ALUMNI_PROVIDER_UNADMITTED,
    );
    expect(partial.prisma.idempotency_keys.deleteMany).not.toHaveBeenCalled();
  });

  it('rethrows any other adapter error', async () => {
    const s = setup({
      deliver: jest.fn().mockRejectedValue(new Error('boom')),
    } as never);
    await expect(s.run()).rejects.toThrow('boom');
  });

  it('reports the denial code only when something was denied', async () => {
    const s = setup();
    s.prisma.alumni_event_invitations.count.mockImplementation(
      async ({ where }: { where: { state: string } }) =>
        where.state === 'DENIED' ? 2 : 0,
    );
    expect(await s.run()).toMatchObject({
      denied: 2,
      denial_code: ErrorCode.ALUMNI_CONSENT_MISSING,
    });
  });
});

describe('queueEventInvitations', () => {
  it('inserts the derived audience in bounded chunks scoped to the publication', async () => {
    const createMany = jest.fn(async ({ data }: { data: unknown[] }) => ({
      count: data.length,
    }));
    const ids = Array.from({ length: 1001 }, (_, i) => `r-${i}`);
    const queued = await queueEventInvitations(
      { alumni_event_invitations: { createMany } } as never,
      { tenant_id: T, organization_id: ORG },
      'pub-1',
      ids,
    );
    expect(queued).toBe(1001);
    expect(createMany).toHaveBeenCalledTimes(2);
    expect(createMany.mock.calls[0][0].data[0]).toEqual({
      tenant_id: T,
      organization_id: ORG,
      publication_id: 'pub-1',
      recipient_profile_id: 'r-0',
      state: 'QUEUED',
    });
  });
});
