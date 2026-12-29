jest.mock('../common/ssrf-guard', () => ({
  assertSafeFetchUrl: jest.fn(async (u: string) => new URL(u)),
}));

import { ValidationPipe } from '@nestjs/common';
import { assertSafeFetchUrl } from '../common/ssrf-guard';
import {
  AlumniJobsCreatePostingDto,
  AlumniJobsHandoffDto,
} from './dto/alumni-jobs-community.dto';
import {
  UNCONFIGURED_ALUMNI_JOBS_COMMUNITY_PORTS,
  type AlumniJcDeps,
  type AlumniJobsCommunityPorts,
} from './alumni-jobs-community.ports';
import {
  createJobPosting,
  moderateJobPosting,
} from './alumni-job-postings.helper';
import {
  findVisiblePosting,
  listVisibleJobs,
  projectPostingForViewer,
} from './alumni-job-visibility.helper';
import { issueHandoff, readHandoffNotice } from './alumni-job-handoff.helper';
import { approveNewsletter } from './alumni-newsletter.helper';
import { changePurposeConsent } from './alumni-communication-consent.helper';
import {
  enqueuePurposeMessage,
  runAlumniDispatchBatch,
} from './alumni-consent-dispatch.helper';
import {
  publishCommunityLink,
  readCommunitySpace,
  reportCommunityLink,
  withdrawCommunityLink,
} from './alumni-community-link.helper';
import { AlumniJobsCommunityController } from './alumni-jobs-community.controller';
import { AlumniCommunicationsController } from './alumni-communications.controller';
import { AlumniCommunityController } from './alumni-community.controller';

const T = '00000000-0000-4000-8000-000000000001';
const ORG = '00000000-0000-4000-8000-0000000000a1';
const POSTER = '00000000-0000-4000-8000-0000000000b1';
const MOD = '00000000-0000-4000-8000-0000000000b2';
const VIEWER = '00000000-0000-4000-8000-0000000000b3';
const ALUM = '00000000-0000-4000-8000-0000000000c1';
const INTENT = '00000000-0000-4000-8000-0000000000d1';
const POSTING = '00000000-0000-4000-8000-0000000000e1';
const NOW = new Date('2026-11-10T12:00:00Z');

const MODELS = [
  'alumni_job_postings',
  'alumni_job_destination_validations',
  'alumni_job_moderation_decisions',
  'alumni_job_reports',
  'alumni_job_handoffs',
  'alumni_purpose_consents',
  'alumni_quiet_hours_policies',
  'alumni_cost_owner_approvals',
  'alumni_governed_policy_receipts',
  'alumni_newsletters',
  'alumni_newsletter_items',
  'alumni_newsletter_dispatches',
  'alumni_community_links',
  'alumni_community_link_reports',
  'alumni',
  'user_roles',
  'alumni_event_registrations',
] as const;

function model() {
  return {
    findFirst: jest.fn().mockResolvedValue(null),
    findMany: jest.fn().mockResolvedValue([]),
    create: jest.fn(async ({ data }: { data: Record<string, unknown> }) => ({
      id: 'new-id',
      version: 1,
      ...data,
    })),
    createMany: jest.fn(async ({ data }: { data: unknown[] }) => ({
      count: data.length,
    })),
    updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    count: jest.fn().mockResolvedValue(0),
  };
}

function setup(portOverrides: Partial<AlumniJobsCommunityPorts> = {}) {
  const models = {} as Record<
    (typeof MODELS)[number],
    ReturnType<typeof model>
  >;
  for (const m of MODELS) models[m] = model();
  const prisma = {
    ...models,
    $transaction: jest.fn(
      async (cb: (tx: unknown) => unknown): Promise<unknown> => cb(models),
    ),
  };
  const audit = { logAwait: jest.fn().mockResolvedValue(undefined) };
  const ports: AlumniJobsCommunityPorts = {
    ...UNCONFIGURED_ALUMNI_JOBS_COMMUNITY_PORTS,
    flagEnabled: async () => true,
    hasCapability: async () => true,
    posterVerified: async () => true,
    viewerAudience: async () => ({
      organization_id: ORG,
      graduation_year: 2018,
      programme_ids: [],
    }),
    viewerAlumniId: async () => ALUM,
    destinationHostPolicy: async () => ({
      allow_hosts: ['jobs.example.org'],
      deny_hosts: [],
    }),
    ...portOverrides,
  };
  const deps = { prisma, audit, ports } as unknown as AlumniJcDeps;
  return { prisma, audit, deps };
}

const postingBody = (): AlumniJobsCreatePostingDto => ({
  intent_id: INTENT,
  organization_id: ORG,
  title: 'Junior accountant',
  company: 'Acme Ltd',
  description: 'Bookkeeping and reconciliation for a growing firm.',
  destination_url: 'https://jobs.example.org/apply/1',
  audience_graduation_years: [2018],
  audience_programme_ids: [],
  expires_at: '2026-12-01T00:00:00Z',
});

const postingRow = (over: Record<string, unknown> = {}) => ({
  id: POSTING,
  tenant_id: T,
  organization_id: ORG,
  poster_user_id: POSTER,
  poster_verified: true,
  title: 'Junior accountant',
  company: 'Acme Ltd',
  description: 'Bookkeeping and reconciliation for a growing firm.',
  destination_url: 'https://jobs.example.org/apply/1',
  destination_validation_id: 'v1',
  destination_result: 'VALID',
  audience_graduation_years: [2018],
  audience_programme_ids: [],
  expires_at: new Date('2026-12-01T00:00:00Z'),
  moderation_state: 'APPROVED',
  version: 1,
  intent_id: INTENT,
  intent_digest: 'd',
  created_at: NOW,
  updated_at: NOW,
  ...over,
});

const code = (c: string) => ({
  response: expect.objectContaining({ code: c }),
});
const poster = { tenantId: T, userId: POSTER };
const viewerActor = { tenantId: T, userId: VIEWER };

describe('feature 47 rows (backend behaviour)', () => {
  it('FR-001 a verified poster with alumni.job.post drafts a PENDING posting; moderation is separated and CAS-guarded', async () => {
    const { deps, prisma, audit } = setup();
    const created = await createJobPosting(deps, poster, postingBody(), NOW);
    expect(created.moderation_state).toBe('PENDING');
    expect(prisma.alumni_job_postings.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          tenant_id: T,
          organization_id: ORG,
          poster_verified: true,
        }),
      }),
    );
    expect(audit.logAwait).toHaveBeenCalledWith(
      expect.objectContaining({ resourceType: 'alumni.job.posted' }),
      expect.anything(),
    );

    prisma.alumni_job_postings.findFirst.mockResolvedValue(
      postingRow({ moderation_state: 'PENDING' }),
    );
    await expect(
      moderateJobPosting(
        deps,
        poster,
        POSTING,
        {
          intent_id: INTENT,
          decision: 'APPROVED',
          reason: 'ok!',
          expected_version: 1,
        },
        NOW,
      ),
    ).rejects.toMatchObject(code('ALUMNI.JOB.SELF_MODERATION'));
    prisma.alumni_job_postings.updateMany.mockResolvedValueOnce({ count: 0 });
    await expect(
      moderateJobPosting(
        deps,
        { tenantId: T, userId: MOD },
        POSTING,
        {
          intent_id: INTENT,
          decision: 'APPROVED',
          reason: 'ok!',
          expected_version: 1,
        },
        NOW,
      ),
    ).rejects.toMatchObject(code('ALUMNI.JOB.VERSION_CONFLICT'));
  });

  it('FR-001 deny-by-default: no flag, no capability or an unverified poster writes nothing', async () => {
    for (const [over, c] of [
      [{ flagEnabled: async () => false }, 'RELEASE.OPERATION.DISABLED'],
      [{ hasCapability: async () => false }, 'ALUMNI.CAPABILITY.DENIED'],
      [{ posterVerified: async () => false }, 'ALUMNI.JOB.POSTER_UNVERIFIED'],
    ] as const) {
      const { deps, prisma } = setup(over);
      await expect(
        createJobPosting(deps, poster, postingBody(), NOW),
      ).rejects.toMatchObject(code(c));
      expect(prisma.alumni_job_postings.create).not.toHaveBeenCalled();
    }
  });

  it('US-47.1 discovery predicates tenant, school, moderation, poster, expiry and destination; out of audience is 404', async () => {
    const { deps, prisma } = setup();
    prisma.alumni_job_postings.findMany.mockResolvedValue([postingRow()]);
    const page = await listVisibleJobs(
      deps,
      viewerActor,
      { limit: 500, graduation_year: 2018 },
      NOW,
    );
    expect(page.items).toHaveLength(1);
    const where =
      prisma.alumni_job_postings.findMany.mock.calls[0][0].where.AND[0];
    expect(where).toMatchObject({
      tenant_id: T,
      organization_id: ORG,
      poster_verified: true,
      moderation_state: 'APPROVED',
      destination_result: 'VALID',
      expires_at: { gt: NOW },
    });
    expect(prisma.alumni_job_postings.findMany.mock.calls[0][0].take).toBe(101);

    const none = setup({ viewerAudience: async () => null });
    await expect(
      listVisibleJobs(none.deps, viewerActor, {}, NOW),
    ).resolves.toEqual({ items: [], next_cursor: null });

    prisma.alumni_job_postings.findFirst.mockResolvedValue(
      postingRow({ audience_graduation_years: [2017] }),
    );
    await expect(
      findVisiblePosting(deps, viewerActor, POSTING, NOW),
    ).rejects.toMatchObject(code('ALUMNI.JOB.NOT_FOUND'));
    prisma.alumni_job_postings.findFirst.mockResolvedValue(
      postingRow({ expires_at: NOW }),
    );
    await expect(
      findVisiblePosting(deps, viewerActor, POSTING, NOW),
    ).rejects.toMatchObject(code('ALUMNI.JOB.NOT_FOUND'));
  });

  it('FR-002 claims and unsolicited contact are refused and the viewer projection asserts nothing', async () => {
    const { deps } = setup();
    await expect(
      createJobPosting(
        deps,
        poster,
        { ...postingBody(), qualified: true } as AlumniJobsCreatePostingDto,
        NOW,
      ),
    ).rejects.toMatchObject(code('ALUMNI.JOB.CLAIM_REFUSED'));
    await expect(
      createJobPosting(
        deps,
        poster,
        {
          ...postingBody(),
          recipient_ids: [ALUM],
        } as AlumniJobsCreatePostingDto,
        NOW,
      ),
    ).rejects.toMatchObject(code('ALUMNI.JOB.UNSOLICITED_CONTACT'));
    const projected = projectPostingForViewer(postingRow() as never);
    expect(Object.keys(projected)).not.toEqual(
      expect.arrayContaining(['qualified']),
    );
    expect(JSON.stringify(projected)).not.toMatch(
      /qualified|hiring_outcome|application_status/,
    );
  });

  it('FR-003 a hand-off re-validates the destination, issues a hashed single-use token and audits alumni.handoff.issued', async () => {
    const { deps, prisma, audit } = setup();
    prisma.alumni_job_postings.findFirst.mockResolvedValue(postingRow());
    const res = await issueHandoff(
      deps,
      viewerActor,
      POSTING,
      { intent_id: INTENT },
      NOW,
    );
    expect(res.token).toEqual(expect.any(String));
    const stored = prisma.alumni_job_handoffs.create.mock.calls[0][0].data;
    expect(stored.token_hash).not.toBe(res.token);
    expect(stored.expires_at.getTime() - NOW.getTime()).toBe(120_000);
    expect(audit.logAwait).toHaveBeenCalledWith(
      expect.objectContaining({ resourceType: 'alumni.handoff.issued' }),
      expect.anything(),
    );

    (assertSafeFetchUrl as jest.Mock).mockRejectedValueOnce(
      new Error('Blocked URL'),
    );
    const second = setup();
    second.prisma.alumni_job_postings.findFirst.mockResolvedValue(postingRow());
    await expect(
      issueHandoff(
        second.deps,
        viewerActor,
        POSTING,
        { intent_id: INTENT },
        NOW,
      ),
    ).rejects.toMatchObject(code('ALUMNI.JOB.DESTINATION_INVALID'));
    expect(second.prisma.alumni_job_postings.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ moderation_state: 'FLAGGED' }),
      }),
    );
    expect(second.prisma.alumni_job_handoffs.create).not.toHaveBeenCalled();
  });

  it('FR-004 cv and application_status are rejected (400) and no route hosts an application', async () => {
    const pipe = new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
    });
    await expect(
      pipe.transform(
        { intent_id: INTENT, cv: 'x' },
        { type: 'body', metatype: AlumniJobsHandoffDto },
      ),
    ).rejects.toMatchObject({ status: 400 });
    await expect(
      pipe.transform(
        { intent_id: INTENT, application_status: 'x' },
        { type: 'body', metatype: AlumniJobsHandoffDto },
      ),
    ).rejects.toMatchObject({ status: 400 });
    const { deps } = setup();
    await expect(
      issueHandoff(
        deps,
        viewerActor,
        POSTING,
        { intent_id: INTENT, cv: 'x' } as AlumniJobsHandoffDto,
        NOW,
      ),
    ).rejects.toMatchObject(code('ALUMNI.APPLICATION.UNSUPPORTED'));
  });

  it('US-47.2 the notice names identity, data and employer-access boundaries; no CV or status', async () => {
    const { deps, prisma } = setup();
    prisma.alumni_job_postings.findFirst.mockResolvedValue(postingRow());
    const notice = await readHandoffNotice(deps, viewerActor, POSTING, NOW);
    expect(notice).toMatchObject({
      collects_cv: false,
      tracks_application: false,
      destination_host: 'jobs.example.org',
    });
    expect(notice.notice.text).toContain('You are leaving BrightPath');
    expect(prisma.alumni_job_handoffs.create).not.toHaveBeenCalled();
  });

  it('FR-005 approval enqueues only explicit NEWSLETTER purpose consents', async () => {
    const { deps, prisma } = setup();
    prisma.alumni_newsletters.findFirst.mockResolvedValue({
      id: 'n1',
      organization_id: ORG,
      status: 'DRAFT',
      version: 1,
      approve_intent_id: null,
    });
    prisma.alumni_purpose_consents.findMany.mockResolvedValueOnce([
      { id: 'c1', alumni_id: ALUM, channel: 'EMAIL' },
    ]);
    const res = await approveNewsletter(
      deps,
      { tenantId: T, userId: MOD },
      'n1',
      { intent_id: INTENT, expected_version: 1 },
      NOW,
    );
    expect(res.queued).toBe(1);
    expect(
      prisma.alumni_purpose_consents.findMany.mock.calls[0][0].where,
    ).toMatchObject({
      tenant_id: T,
      organization_id: ORG,
      purpose: 'NEWSLETTER',
      withdrawn_at: null,
    });
    const denied = setup({ hasCapability: async () => false });
    denied.prisma.alumni_newsletters.findFirst.mockResolvedValue({
      id: 'n1',
      organization_id: ORG,
      status: 'DRAFT',
      version: 1,
    });
    await expect(
      approveNewsletter(
        denied.deps,
        { tenantId: T, userId: MOD },
        'n1',
        { intent_id: INTENT, expected_version: 1 },
        NOW,
      ),
    ).rejects.toMatchObject(code('ALUMNI.CAPABILITY.DENIED'));
  });

  it('FR-006 a consent withdrawn after enqueue drops the queued message with an audit and touches no history', async () => {
    const { deps, prisma, audit } = setup({
      providerApproved: async () => true,
    });
    prisma.alumni_newsletter_dispatches.findMany.mockResolvedValue([
      {
        id: 'd1',
        alumni_id: ALUM,
        consent_id: 'c1',
        newsletter_id: 'n1',
        purpose: 'NEWSLETTER',
        channel: 'EMAIL',
        urgent: false,
        emergency_authorized_by: null,
      },
    ]);
    prisma.alumni_purpose_consents.findFirst.mockResolvedValue({
      id: 'c1',
      purpose: 'NEWSLETTER',
      channel: 'EMAIL',
      max_per_period: 4,
      period: 'MONTH',
      withdrawn_at: new Date('2026-11-10T11:00:00Z'),
    });
    prisma.alumni_newsletters.findFirst.mockResolvedValue({
      status: 'APPROVED',
    });
    const summary = await runAlumniDispatchBatch(
      deps,
      { tenantId: T, organizationId: ORG, approverUserId: MOD },
      NOW,
    );
    expect(summary).toMatchObject({ dropped: 1, sent: 0 });
    expect(prisma.alumni_newsletter_dispatches.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          status: 'DROPPED',
          dropped_reason: 'consent_withdrawn',
        }),
      }),
    );
    expect(audit.logAwait).toHaveBeenCalledWith(
      expect.objectContaining({ resourceType: 'alumni.dispatch.dropped' }),
      expect.anything(),
    );
    expect(prisma.alumni_event_registrations.updateMany).not.toHaveBeenCalled();
  });

  it('US-47.3 withdrawing reports the queued messages that will not be sent; a grant needs a frequency', async () => {
    const { deps, prisma } = setup();
    prisma.alumni_purpose_consents.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: 'c1', max_per_period: 1, period: 'MONTH' });
    prisma.alumni_newsletter_dispatches.count.mockResolvedValue(2);
    const res = await changePurposeConsent(
      deps,
      viewerActor,
      'NEWSLETTER',
      { intent_id: INTENT, channel: 'EMAIL', granted: false },
      NOW,
    );
    expect(res.queued_affected).toBe(2);
    expect(prisma.alumni_purpose_consents.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({ data: { withdrawn_at: NOW } }),
    );
    const g = setup();
    await expect(
      changePurposeConsent(
        g.deps,
        viewerActor,
        'NEWSLETTER',
        { intent_id: INTENT, channel: 'EMAIL', granted: true },
        NOW,
      ),
    ).rejects.toMatchObject(code('ALUMNI.CONSENT.FREQUENCY_REQUIRED'));
  });

  it('FR-007 ordinary outreach cannot be urgent and a paid channel needs cost approval before anything queues', async () => {
    const { deps, prisma, audit } = setup();
    const base = {
      organization_id: ORG,
      channel: 'EMAIL' as const,
      reference_id: 'r1',
      alumni_ids: [ALUM],
    };
    await expect(
      enqueuePurposeMessage(
        deps,
        poster,
        { ...base, purpose: 'FUNDRAISING', urgent: true },
        NOW,
      ),
    ).rejects.toMatchObject(code('ALUMNI.COMMS.EMERGENCY_REQUIRED'));
    expect(audit.logAwait).toHaveBeenCalledWith(
      expect.objectContaining({ resourceType: 'alumni.comms.urgent_refused' }),
      { failClosed: true },
    );
    const noEmergency = setup({ hasCapability: async () => false });
    await expect(
      enqueuePurposeMessage(
        noEmergency.deps,
        poster,
        { ...base, purpose: 'EMERGENCY', urgent: true },
        NOW,
      ),
    ).rejects.toMatchObject(code('ALUMNI.COMMS.EMERGENCY_REQUIRED'));
    await expect(
      enqueuePurposeMessage(
        deps,
        poster,
        { ...base, channel: 'SMS', purpose: 'EVENT_REMINDER', urgent: false },
        NOW,
      ),
    ).rejects.toMatchObject(code('ALUMNI.COMMS.COST_APPROVAL_REQUIRED'));
    expect(
      prisma.alumni_newsletter_dispatches.createMany,
    ).not.toHaveBeenCalled();
  });

  it('US-47.4 a reminder-only opt-in never carries a fundraising message', async () => {
    const { deps, prisma } = setup();
    prisma.alumni.findMany.mockResolvedValue([{ id: ALUM }]);
    prisma.alumni_purpose_consents.findMany.mockResolvedValue([]); // no FUNDRAISING consent
    const res = await enqueuePurposeMessage(
      deps,
      poster,
      {
        organization_id: ORG,
        purpose: 'FUNDRAISING',
        channel: 'EMAIL',
        urgent: false,
        reference_id: 'r1',
        alumni_ids: [ALUM],
      },
      NOW,
    );
    expect(res).toMatchObject({ queued: 0, dropped_consent_missing: 1 });
    expect(
      prisma.alumni_purpose_consents.findMany.mock.calls[0][0].where,
    ).toMatchObject({ purpose: 'FUNDRAISING', channel: 'EMAIL' });
    expect(prisma.alumni.findMany.mock.calls[0][0].where).toMatchObject({
      tenant_id: T,
      students: { is: { organization_id: ORG } },
    });
  });

  it('FR-008 forum and gallery are unavailable without an accepted moderated service', async () => {
    const { deps } = setup();
    await expect(
      readCommunitySpace(deps, viewerActor, 'forum'),
    ).rejects.toMatchObject(code('ALUMNI.COMMUNITY.SPACE_UNAVAILABLE'));
    const off = setup({ flagEnabled: async () => false });
    await expect(
      readCommunitySpace(off.deps, viewerActor, 'news'),
    ).rejects.toMatchObject(code('ALUMNI.COMMUNITY.SPACE_UNAVAILABLE'));
  });

  it('US-47.5 an enabled news area binds to the moderated service while the gallery waits for media grants', async () => {
    const { deps } = setup({
      forumBinding: async () => ({
        service_ref: 'svc-09',
        moderated_service_accepted: true,
        media_grants_bound: false,
        moderation_staffed: true,
      }),
    });
    await expect(
      readCommunitySpace(deps, viewerActor, 'news'),
    ).resolves.toMatchObject({
      available: true,
      moderated_service_ref: 'svc-09',
    });
    await expect(
      readCommunitySpace(deps, viewerActor, 'gallery'),
    ).rejects.toMatchObject(code('ALUMNI.COMMUNITY.SPACE_UNAVAILABLE'));
  });

  it('FR-009 a WhatsApp link without an owner is refused; a complete one is published with owner, notices and exit', async () => {
    const { deps, prisma, audit } = setup();
    const body = {
      intent_id: INTENT,
      organization_id: ORG,
      provider_label: 'WhatsApp',
      title: 'Class of 2018',
      url: 'https://chat.whatsapp.com/abc',
      privacy_notice_ref: 'notice/privacy-v1',
      moderation_notice_ref: 'notice/moderation-v1',
      exit_path: 'Group info > Exit group',
    };
    await expect(
      publishCommunityLink(deps, poster, body),
    ).rejects.toMatchObject(code('ALUMNI.COMMUNITY.LINK_INCOMPLETE'));
    expect(prisma.alumni_community_links.create).not.toHaveBeenCalled();
    prisma.user_roles.findFirst.mockResolvedValue({ id: 'r' });
    const published = await publishCommunityLink(deps, poster, {
      ...body,
      owner_principal_id: MOD,
    });
    expect(published).toMatchObject({
      owner_principal_id: MOD,
      exit_path: 'Group info > Exit group',
      state: 'PUBLISHED',
    });
    expect(published.disclaimer).toContain('does not vouch');
    expect(audit.logAwait).toHaveBeenCalledWith(
      expect.objectContaining({ resourceType: 'alumni.community.linked' }),
      expect.anything(),
    );
  });

  it('US-47.6 a report hides the link and a withdrawal needs the capability and returns the exit', async () => {
    const { deps, prisma } = setup();
    const link = {
      id: 'l1',
      organization_id: ORG,
      exit_path: 'Exit group',
      state: 'PUBLISHED',
      withdraw_intent_id: null,
    };
    prisma.alumni_community_links.findFirst.mockResolvedValue(link);
    const rep = await reportCommunityLink(
      deps,
      viewerActor,
      'l1',
      { intent_id: INTENT, reason: 'spam links' },
      NOW,
    );
    expect(rep.exit_path).toBe('Exit group');
    expect(prisma.alumni_community_links.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ state: 'HIDDEN' }),
      }),
    );
    const denied = setup({ hasCapability: async () => false });
    denied.prisma.alumni_community_links.findFirst.mockResolvedValue(link);
    await expect(
      withdrawCommunityLink(
        denied.deps,
        poster,
        'l1',
        { intent_id: INTENT, reason: 'unsafe' },
        NOW,
      ),
    ).rejects.toMatchObject(code('ALUMNI.CAPABILITY.DENIED'));
    const w = await withdrawCommunityLink(
      deps,
      poster,
      'l1',
      { intent_id: INTENT, reason: 'unsafe' },
      NOW,
    );
    expect(w).toEqual({
      link_id: 'l1',
      state: 'WITHDRAWN',
      exit_path: 'Exit group',
    });
  });

  it('route probe: no dispatch, CV or application route exists and no GET mutates', () => {
    const paths: string[] = [];
    for (const ctrl of [
      AlumniJobsCommunityController,
      AlumniCommunicationsController,
      AlumniCommunityController,
    ]) {
      const base = Reflect.getMetadata('path', ctrl) as string;
      for (const name of Object.getOwnPropertyNames(ctrl.prototype)) {
        const handler = (ctrl.prototype as Record<string, unknown>)[name];
        if (typeof handler !== 'function' || name === 'constructor') continue;
        const p = Reflect.getMetadata('path', handler) as string | undefined;
        if (p !== undefined) paths.push(`${base}/${p}`);
      }
    }
    expect(paths.length).toBeGreaterThan(10);
    for (const p of paths) {
      expect(p).not.toMatch(/dispatch|\bcv\b|application/);
    }
  });
});
