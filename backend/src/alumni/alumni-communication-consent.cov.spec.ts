import { ErrorCode } from '../common/errors';
import { alumniIntentDigest } from './alumni-jobs-community.ports';
import { changePurposeConsent } from './alumni-communication-consent.helper';

const actor = { tenantId: 't1', userId: 'u1' } as never;
const NOW = new Date('2026-11-01T00:00:00Z');
const body = (over: Record<string, unknown> = {}) =>
  ({
    intent_id: 'i1',
    channel: 'EMAIL',
    granted: true,
    max_per_period: 2,
    period: 'WEEK',
    ...over,
  }) as never;

function deps(
  over: {
    audience?: unknown;
    alumniId?: string | null;
    prior?: unknown;
    active?: unknown;
  } = {},
) {
  const consents = {
    findFirst: jest
      .fn()
      .mockResolvedValueOnce(over.prior ?? null)
      .mockResolvedValue(over.active ?? null),
    updateMany: jest.fn(),
    create: jest.fn(async ({ data }: { data: Record<string, unknown> }) => ({
      id: 'c1',
      granted_at: NOW,
      ...data,
    })),
  };
  const prisma = {
    alumni_purpose_consents: consents,
    alumni_newsletter_dispatches: { count: jest.fn().mockResolvedValue(3) },
    $transaction: jest.fn(async (fn: (tx: unknown) => unknown) => fn(prisma)),
  };
  const d = {
    prisma,
    audit: { logAwait: jest.fn() },
    ports: {
      flagEnabled: jest.fn().mockResolvedValue(true),
      viewerAudience: jest
        .fn()
        .mockResolvedValue(
          'audience' in over ? over.audience : { organization_id: 'o1' },
        ),
      viewerAlumniId: jest
        .fn()
        .mockResolvedValue('alumniId' in over ? over.alumniId : 'a1'),
    },
  };
  return { d: d as never, consents, prisma, audit: d.audit };
}

describe('changePurposeConsent uncovered branches', () => {
  it('refuses a caller with no alumni relationship', async () => {
    const { d, consents } = deps({ audience: null });
    await expect(
      changePurposeConsent(d, actor, 'NEWSLETTER' as never, body(), NOW),
    ).rejects.toMatchObject({
      response: expect.objectContaining({
        code: ErrorCode.ALUMNI_RELATIONSHIP_NOT_FOUND,
      }),
    });
    expect(consents.create).not.toHaveBeenCalled();
  });

  it('replays a committed receipt without writing', async () => {
    const b = body();
    const digest = alumniIntentDigest(
      'alumni.consent.change',
      actor,
      'NEWSLETTER',
      b,
    );
    const prior = {
      id: 'c0',
      purpose: 'NEWSLETTER',
      channel: 'EMAIL',
      max_per_period: 2,
      period: 'WEEK',
      receipt_id: 'r',
      granted_at: NOW,
      withdrawn_at: null,
      intent_digest: digest,
    };
    const { d, consents, audit } = deps({ prior });
    const out = await changePurposeConsent(
      d,
      actor,
      'NEWSLETTER' as never,
      b,
      NOW,
    );
    expect(out).toMatchObject({
      replayed: true,
      queued_affected: 0,
      consent: { id: 'c0', withdrawn_at: null },
    });
    expect(consents.create).not.toHaveBeenCalled();
    expect(audit.logAwait).not.toHaveBeenCalled();
  });

  it('refuses withdrawing a consent that is not active, scoped by tenant and school', async () => {
    const { d, consents } = deps();
    await expect(
      changePurposeConsent(
        d,
        actor,
        'NEWSLETTER' as never,
        body({ granted: false }),
        NOW,
      ),
    ).rejects.toMatchObject({
      response: expect.objectContaining({
        code: ErrorCode.ALUMNI_CONSENT_NOT_FOUND,
      }),
    });
    expect(consents.findFirst).toHaveBeenLastCalledWith({
      where: expect.objectContaining({
        tenant_id: 't1',
        organization_id: 'o1',
        alumni_id: 'a1',
        withdrawn_at: null,
      }),
    });
  });
});
