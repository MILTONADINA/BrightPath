import { ConflictException } from '@nestjs/common';
import { DomainException } from '../common/errors';
import { alumniIntentDigest } from './alumni-jobs-community.ports';
import {
  approveNewsletter,
  composeNewsletter,
} from './alumni-newsletter.helper';

const actor = { tenantId: 't1', userId: 'u1' };
const NOW = new Date('2026-11-01T00:00:00Z');

function setup(flag = true, cap = true) {
  const tx = {
    alumni_newsletters: {
      create: jest.fn(async ({ data }) => ({ id: 'n1', version: 1, ...data })),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    alumni_newsletter_items: {
      createMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    alumni_purpose_consents: { findMany: jest.fn().mockResolvedValue([]) },
    alumni_newsletter_dispatches: {
      createMany: jest.fn(async ({ data }) => ({ count: data.length })),
    },
  };
  const prisma = {
    alumni_newsletters: { findFirst: jest.fn().mockResolvedValue(null) },
    $transaction: jest.fn((fn: (t: typeof tx) => unknown) => fn(tx)),
  };
  const audit = { logAwait: jest.fn().mockResolvedValue(undefined) };
  const ports = {
    flagEnabled: jest.fn().mockResolvedValue(flag),
    hasCapability: jest.fn().mockResolvedValue(cap),
  };
  return { deps: { prisma, audit, ports } as never, prisma, tx, audit, ports };
}

const COMPOSE = {
  organization_id: 'o1',
  title: 'Hi',
  intent_id: 'i1',
  items: [
    { kind: 'EVENT', body: 'b' },
    { kind: 'ACHIEVEMENT', body: 'c' },
  ],
};

describe('composeNewsletter', () => {
  it('creates a DRAFT with ordered items on the leaf school and audits it', async () => {
    const s = setup();
    await expect(
      composeNewsletter(s.deps, actor, COMPOSE as never),
    ).resolves.toEqual({ id: 'n1', status: 'DRAFT', version: 1 });
    expect(s.ports.hasCapability).toHaveBeenCalledWith(
      't1',
      'u1',
      'o1',
      'alumni.newsletter.compose',
    );
    expect(
      s.tx.alumni_newsletter_items.createMany.mock.calls[0][0].data.map(
        (d: { position: number }) => d.position,
      ),
    ).toEqual([0, 1]);
    expect(s.audit.logAwait).toHaveBeenCalledWith(
      expect.objectContaining({ resourceType: 'alumni.newsletter.composed' }),
      expect.anything(),
    );
  });

  it('refuses when the flag is off or the capability is not granted, before any read', async () => {
    for (const s of [setup(false), setup(true, false)]) {
      await expect(
        composeNewsletter(s.deps, actor, COMPOSE as never),
      ).rejects.toBeInstanceOf(DomainException);
      expect(s.prisma.alumni_newsletters.findFirst).not.toHaveBeenCalled();
    }
  });

  it('refuses empty content', async () => {
    const s = setup();
    await expect(
      composeNewsletter(s.deps, actor, { ...COMPOSE, items: [] } as never),
    ).rejects.toMatchObject({ code: 'ALUMNI.NEWSLETTER.CONTENT_EMPTY' });
  });

  it('replays the same intent and refuses a reused intent with different content', async () => {
    const s = setup();
    const digest = alumniIntentDigest(
      'alumni.newsletter.compose',
      actor,
      null,
      COMPOSE,
    );
    s.prisma.alumni_newsletters.findFirst.mockResolvedValue({
      id: 'n0',
      status: 'DRAFT',
      version: 2,
      intent_digest: digest,
    });
    await expect(
      composeNewsletter(s.deps, actor, COMPOSE as never),
    ).resolves.toEqual({ id: 'n0', status: 'DRAFT', version: 2 });
    expect(s.tx.alumni_newsletters.create).not.toHaveBeenCalled();
    await expect(
      composeNewsletter(s.deps, actor, { ...COMPOSE, title: 'X' } as never),
    ).rejects.toBeInstanceOf(ConflictException);
  });
});

describe('approveNewsletter', () => {
  const BODY = { intent_id: 'a1', expected_version: 1 };
  const draft = {
    id: 'n1',
    organization_id: 'o1',
    status: 'DRAFT',
    version: 1,
    approve_intent_id: null,
  };

  it('404s a newsletter outside the tenant', async () => {
    const s = setup();
    await expect(
      approveNewsletter(s.deps, actor, 'n1', BODY as never, NOW),
    ).rejects.toMatchObject({ code: 'ALUMNI.NEWSLETTER.NOT_FOUND' });
    expect(s.prisma.alumni_newsletters.findFirst).toHaveBeenCalledWith({
      where: { id: 'n1', tenant_id: 't1' },
    });
  });

  it('requires the separate approve capability on the newsletter school', async () => {
    const s = setup(true, false);
    s.prisma.alumni_newsletters.findFirst.mockResolvedValue(draft);
    await expect(
      approveNewsletter(s.deps, actor, 'n1', BODY as never, NOW),
    ).rejects.toBeInstanceOf(DomainException);
    expect(s.ports.hasCapability).toHaveBeenCalledWith(
      't1',
      'u1',
      'o1',
      'alumni.newsletter.approve',
    );
    expect(s.prisma.$transaction).not.toHaveBeenCalled();
  });

  it('enqueues one dispatch per active NEWSLETTER consent across chunks', async () => {
    const s = setup();
    s.prisma.alumni_newsletters.findFirst.mockResolvedValue(draft);
    const chunk = Array.from({ length: 500 }, (_, i) => ({
      id: `c${i}`,
      alumni_id: `a${i}`,
      channel: 'EMAIL',
    }));
    s.tx.alumni_purpose_consents.findMany
      .mockResolvedValueOnce(chunk)
      .mockResolvedValueOnce([{ id: 'z', alumni_id: 'az', channel: 'SMS' }]);
    const r = await approveNewsletter(s.deps, actor, 'n1', BODY as never, NOW);
    expect(r).toEqual({
      id: 'n1',
      status: 'APPROVED',
      version: 2,
      queued: 501,
    });
    const second = s.tx.alumni_purpose_consents.findMany.mock.calls[1][0].where;
    expect(second).toMatchObject({
      tenant_id: 't1',
      organization_id: 'o1',
      purpose: 'NEWSLETTER',
      withdrawn_at: null,
      id: { gt: 'c499' },
    });
    expect(
      s.tx.alumni_newsletter_dispatches.createMany.mock.calls[1][0].data[0]
        .job_key,
    ).toBe('n1:az:NEWSLETTER:SMS');
  });

  it('queues nothing without consents, and refuses a version conflict', async () => {
    const s = setup();
    s.prisma.alumni_newsletters.findFirst.mockResolvedValue(draft);
    expect(
      (await approveNewsletter(s.deps, actor, 'n1', BODY as never, NOW)).queued,
    ).toBe(0);
    s.tx.alumni_newsletters.updateMany.mockResolvedValue({ count: 0 });
    await expect(
      approveNewsletter(s.deps, actor, 'n1', BODY as never, NOW),
    ).rejects.toMatchObject({ code: 'ALUMNI.NEWSLETTER.VERSION_CONFLICT' });
  });

  it('replays a repeated approval intent and refuses a reused one', async () => {
    const s = setup();
    const digest = alumniIntentDigest(
      'alumni.newsletter.approve',
      actor,
      'n1',
      BODY,
    );
    s.prisma.alumni_newsletters.findFirst.mockResolvedValue({
      ...draft,
      status: 'APPROVED',
      version: 2,
      approve_intent_id: 'a1',
      approve_intent_digest: digest,
    });
    await expect(
      approveNewsletter(s.deps, actor, 'n1', BODY as never, NOW),
    ).resolves.toEqual({
      id: 'n1',
      status: 'APPROVED',
      version: 2,
      queued: null,
    });
    s.prisma.alumni_newsletters.findFirst.mockResolvedValue({
      ...draft,
      approve_intent_id: 'a1',
      approve_intent_digest: null,
    });
    await expect(
      approveNewsletter(s.deps, actor, 'n1', BODY as never, NOW),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(s.prisma.$transaction).not.toHaveBeenCalled();
  });
});
