import { ConflictException } from '@nestjs/common';
import { ErrorCode } from '../common/errors';
import { alumniIntentDigest } from './alumni-jobs-community.ports';
import {
  publishCommunityLink,
  withdrawCommunityLink,
} from './alumni-community-link.helper';

const actor = { tenantId: 't1', userId: 'u1' } as never;
const NOW = new Date('2026-11-01T00:10:00Z');
const pub = () =>
  ({
    intent_id: 'i1',
    organization_id: 'o1',
    provider_label: 'P',
    title: 'T',
    url: 'https://example.org/x',
    owner_principal_id: 'owner',
    privacy_notice_ref: 'pn',
    moderation_notice_ref: 'mn',
    exit_path: '/exit',
  }) as never;

function setup(
  over: {
    owner?: unknown;
    prior?: unknown;
    link?: unknown;
    oldest?: unknown;
  } = {},
) {
  const tx = {
    alumni_community_links: {
      create: jest.fn(async ({ data }: { data: Record<string, unknown> }) => ({
        id: 'l1',
        ...data,
      })),
      updateMany: jest.fn(),
    },
    alumni_community_link_reports: { updateMany: jest.fn() },
  };
  const prisma = {
    user_roles: {
      findFirst: jest.fn(async () =>
        'owner' in over ? over.owner : { id: 'r' },
      ),
    },
    alumni_community_links: {
      findFirst: jest.fn(
        async ({ where }: { where: Record<string, unknown> }) =>
          where.intent_id ? (over.prior ?? null) : (over.link ?? null),
      ),
    },
    alumni_community_link_reports: {
      findFirst: jest.fn(async () => over.oldest ?? null),
    },
    $transaction: jest.fn(async (fn: (t: unknown) => unknown) => fn(tx)),
  };
  const ports = {
    flagEnabled: jest.fn(async () => true),
    hasCapability: jest.fn(async () => true),
  };
  const audit = { logAwait: jest.fn() };
  return { deps: { prisma, ports, audit } as never, prisma, tx, audit };
}
const codeOf = async (p: Promise<unknown>) => {
  try {
    await p;
  } catch (e) {
    return (e as { response?: { code?: string } }).response?.code;
  }
  throw new Error('expected refusal');
};

describe('publishCommunityLink guards', () => {
  it('refuses an owner who holds no role in this school or tenant-wide', async () => {
    const s = setup({ owner: null });
    expect(await codeOf(publishCommunityLink(s.deps, actor, pub()))).toBe(
      ErrorCode.ALUMNI_COMMUNITY_LINK_INCOMPLETE,
    );
    expect(s.prisma.user_roles.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          user_id: 'owner',
          tenant_id: 't1',
          OR: [{ organization_id: 'o1' }, { organization_id: null }],
        },
      }),
    );
    expect(s.tx.alumni_community_links.create).not.toHaveBeenCalled();
  });

  it('replays a committed intent without a second write', async () => {
    const body = pub();
    const row = {
      id: 'l0',
      organization_id: 'o1',
      provider_label: 'P',
      title: 'T',
      url: 'https://example.org/x',
      owner_principal_id: 'owner',
      privacy_notice_ref: 'pn',
      moderation_notice_ref: 'mn',
      exit_path: '/exit',
      state: 'PUBLISHED',
      intent_digest: alumniIntentDigest(
        'alumni.community.link',
        actor,
        null,
        body,
      ),
    };
    const s = setup({ prior: row });
    expect(await publishCommunityLink(s.deps, actor, body)).toMatchObject({
      id: 'l0',
    });
    expect(s.tx.alumni_community_links.create).not.toHaveBeenCalled();
  });
});

describe('withdrawCommunityLink guards', () => {
  const wbody = { intent_id: 'w1', reason: 'abuse' } as never;
  const link = {
    id: 'l1',
    organization_id: 'o1',
    state: 'WITHDRAWN',
    exit_path: '/exit',
    withdraw_intent_id: 'w1',
    withdraw_intent_digest: alumniIntentDigest(
      'alumni.community.withdraw',
      actor,
      'l1',
      wbody,
    ),
  };

  it('answers not-found for a link outside the tenant', async () => {
    const s = setup({ link: null });
    expect(
      await codeOf(withdrawCommunityLink(s.deps, actor, 'l-x', wbody, NOW)),
    ).toBe(ErrorCode.ALUMNI_COMMUNITY_LINK_NOT_FOUND);
    expect(s.prisma.alumni_community_links.findFirst).toHaveBeenCalledWith({
      where: { id: 'l-x', tenant_id: 't1' },
    });
  });

  it('replays the same withdrawal and refuses a reused intent with another body', async () => {
    const s = setup({ link });
    expect(
      await withdrawCommunityLink(s.deps, actor, 'l1', wbody, NOW),
    ).toEqual({ link_id: 'l1', state: 'WITHDRAWN', exit_path: '/exit' });
    expect(s.prisma.$transaction).not.toHaveBeenCalled();
    await expect(
      withdrawCommunityLink(
        s.deps,
        actor,
        'l1',
        { intent_id: 'w1', reason: 'other' } as never,
        NOW,
      ),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('withdraws, resolves open reports school-scoped and emits the oldest report age', async () => {
    const s = setup({
      link: { ...link, withdraw_intent_id: null },
      oldest: { created_at: new Date('2026-11-01T00:00:00Z') },
    });
    const out = await withdrawCommunityLink(s.deps, actor, 'l1', wbody, NOW);
    expect(out).toEqual({
      link_id: 'l1',
      state: 'WITHDRAWN',
      exit_path: '/exit',
    });
    expect(s.tx.alumni_community_link_reports.updateMany).toHaveBeenCalledWith({
      where: {
        tenant_id: 't1',
        organization_id: 'o1',
        link_id: 'l1',
        resolved_at: null,
      },
      data: { resolved_at: NOW },
    });
    expect(s.audit.logAwait).toHaveBeenCalledTimes(1);
  });
});
