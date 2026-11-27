import { ConflictException } from '@nestjs/common';
import { DomainException, ErrorCode } from '../common/errors';
import { alumniIntentDigest } from './alumni-jobs-community.ports';

jest.mock('./alumni-job-visibility.helper', () => ({
  ...jest.requireActual('./alumni-job-visibility.helper'),
  findVisiblePosting: jest.fn(),
}));
import { findVisiblePosting } from './alumni-job-visibility.helper';
import {
  listCommunityLinks,
  reportCommunityLink,
} from './alumni-community-link.helper';
import { reportJobPosting } from './alumni-job-handoff.helper';

const actor = { tenantId: 't1', userId: 'u1' };
const NOW = new Date('2026-11-01T00:00:00Z');
const link = (id: string) => ({
  id,
  organization_id: 'o1',
  provider_label: 'P',
  title: 'T',
  url: 'https://x',
  owner_principal_id: 'p',
  privacy_notice_ref: 'pn',
  moderation_notice_ref: 'mn',
  exit_path: '/exit',
  state: 'PUBLISHED',
});

function setup(viewer: unknown = { organization_id: 'o1' }, flag = true) {
  const tx = {
    alumni_community_link_reports: {
      create: jest.fn().mockResolvedValue({ id: 'r1' }),
    },
    alumni_community_links: {
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    alumni_job_reports: { create: jest.fn().mockResolvedValue({ id: 'jr1' }) },
  };
  const prisma = {
    alumni_community_links: {
      findMany: jest.fn().mockResolvedValue([]),
      findFirst: jest.fn().mockResolvedValue(link('l1')),
    },
    alumni_community_link_reports: {
      findFirst: jest.fn().mockResolvedValue(null),
    },
    alumni_job_reports: { findFirst: jest.fn().mockResolvedValue(null) },
    $transaction: jest.fn((fn: (t: typeof tx) => unknown) => fn(tx)),
  };
  const ports = {
    flagEnabled: jest.fn().mockResolvedValue(flag),
    viewerAudience: jest.fn().mockResolvedValue(viewer),
  };
  const audit = { logAwait: jest.fn().mockResolvedValue(undefined) };
  return { deps: { prisma, ports, audit } as never, prisma, tx, audit };
}

describe('listCommunityLinks', () => {
  it('lists only published links of the viewer school with a disclaimer and cursor', async () => {
    const s = setup();
    s.prisma.alumni_community_links.findMany.mockResolvedValue([
      link('a'),
      link('b'),
    ]);
    const page = await listCommunityLinks(s.deps, actor, 'c', 1);
    expect(page.next_cursor).toBe('a');
    expect(page.items[0]).toMatchObject({
      id: 'a',
      exit_path: '/exit',
      disclaimer: expect.any(String),
    });
    expect(
      s.prisma.alumni_community_links.findMany.mock.calls[0][0],
    ).toMatchObject({
      where: {
        tenant_id: 't1',
        organization_id: 'o1',
        state: 'PUBLISHED',
        id: { gt: 'c' },
      },
      take: 2,
    });
  });

  it('clamps the page size and returns nothing to a non-alumnus viewer', async () => {
    const s = setup();
    await listCommunityLinks(s.deps, actor, undefined, 0);
    await listCommunityLinks(s.deps, actor, undefined, 999);
    expect(
      s.prisma.alumni_community_links.findMany.mock.calls.map((c) => c[0].take),
    ).toEqual([2, 101]);
    expect(
      s.prisma.alumni_community_links.findMany.mock.calls[0][0].where.id,
    ).toBeUndefined();
    const none = setup(null);
    await expect(
      listCommunityLinks(none.deps, actor, undefined, 10),
    ).resolves.toEqual({ items: [], next_cursor: null });
    expect(none.prisma.alumni_community_links.findMany).not.toHaveBeenCalled();
  });

  it('refuses when the community flag is off', async () => {
    await expect(
      listCommunityLinks(setup(undefined, false).deps, actor, undefined, 10),
    ).rejects.toBeInstanceOf(DomainException);
  });
});

describe('reportCommunityLink', () => {
  const body = { intent_id: 'i1', reason: 'spam' };
  it('records the report, hides the link pending review and audits it', async () => {
    const s = setup();
    await expect(
      reportCommunityLink(s.deps, actor, 'l1', body as never, NOW),
    ).resolves.toEqual({ report_id: 'r1', link_id: 'l1', exit_path: '/exit' });
    expect(s.tx.alumni_community_links.updateMany).toHaveBeenCalledWith({
      where: {
        tenant_id: 't1',
        organization_id: 'o1',
        id: 'l1',
        state: 'PUBLISHED',
      },
      data: { state: 'HIDDEN', updated_at: NOW },
    });
    expect(s.audit.logAwait).toHaveBeenCalledTimes(1);
  });

  it('404s a non-alumnus viewer and a link outside the viewer school', async () => {
    await expect(
      reportCommunityLink(setup(null).deps, actor, 'l1', body as never, NOW),
    ).rejects.toMatchObject({ code: expect.stringContaining('NOT_FOUND') });
    const s = setup();
    s.prisma.alumni_community_links.findFirst.mockResolvedValue(null);
    await expect(
      reportCommunityLink(s.deps, actor, 'l1', body as never, NOW),
    ).rejects.toMatchObject({ code: expect.stringContaining('NOT_FOUND') });
    expect(s.prisma.$transaction).not.toHaveBeenCalled();
  });

  it('replays a repeated intent and refuses a reused one', async () => {
    const s = setup();
    const digest = alumniIntentDigest(
      'alumni.community.report',
      actor,
      'l1',
      body,
    );
    s.prisma.alumni_community_link_reports.findFirst.mockResolvedValue({
      id: 'r0',
      intent_digest: digest,
    });
    await expect(
      reportCommunityLink(s.deps, actor, 'l1', body as never, NOW),
    ).resolves.toEqual({ report_id: 'r0', link_id: 'l1', exit_path: '/exit' });
    await expect(
      reportCommunityLink(
        s.deps,
        actor,
        'l1',
        { ...body, reason: 'other' } as never,
        NOW,
      ),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(s.prisma.$transaction).not.toHaveBeenCalled();
  });
});

describe('reportJobPosting', () => {
  const body = { intent_id: 'j1', reason: 'scam' };
  beforeEach(() =>
    (findVisiblePosting as jest.Mock).mockResolvedValue({
      row: { id: 'p1', organization_id: 'o1' },
      viewer: {},
    }),
  );

  it('records a report on the visible posting school and audits it', async () => {
    const s = setup();
    await expect(
      reportJobPosting(s.deps, actor, 'p1', body as never, NOW),
    ).resolves.toEqual({ report_id: 'jr1', posting_id: 'p1' });
    expect(s.tx.alumni_job_reports.create.mock.calls[0][0].data).toMatchObject({
      tenant_id: 't1',
      organization_id: 'o1',
      posting_id: 'p1',
      reporter_user_id: 'u1',
    });
    expect(s.audit.logAwait).toHaveBeenCalledWith(
      expect.objectContaining({ resourceType: 'alumni.job.reported' }),
      expect.anything(),
    );
  });

  it('replays a repeated intent; an invisible posting is refused before any write', async () => {
    const s = setup();
    s.prisma.alumni_job_reports.findFirst.mockResolvedValue({
      id: 'jr0',
      intent_digest: alumniIntentDigest('alumni.job.report', actor, 'p1', body),
    });
    await expect(
      reportJobPosting(s.deps, actor, 'p1', body as never, NOW),
    ).resolves.toEqual({ report_id: 'jr0', posting_id: 'p1' });
    (findVisiblePosting as jest.Mock).mockRejectedValueOnce(
      new DomainException(ErrorCode.ALUMNI_JOB_NOT_FOUND, 'x'),
    );
    await expect(
      reportJobPosting(s.deps, actor, 'p1', body as never, NOW),
    ).rejects.toBeInstanceOf(DomainException);
    expect(s.prisma.$transaction).not.toHaveBeenCalled();
  });
});
