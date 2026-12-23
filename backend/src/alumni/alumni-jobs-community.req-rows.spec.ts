jest.mock('../common/ssrf-guard', () => ({
  assertSafeFetchUrl: jest.fn(async (u: string) => new URL(u)),
}));

import { ValidationPipe } from '@nestjs/common';
import {
  FORBIDDEN_APPLICATION_KEYS,
  FORBIDDEN_CLAIM_KEYS,
} from '../common/graph-alumni-jobs-community-policy-helper';
import {
  AlumniJobsCreatePostingDto,
  AlumniNewsletterComposeDto,
} from './dto/alumni-jobs-community.dto';
import {
  UNCONFIGURED_ALUMNI_JOBS_COMMUNITY_PORTS,
  type AlumniJcDeps,
  type AlumniJobsCommunityPorts,
} from './alumni-jobs-community.ports';
import { createJobPosting } from './alumni-job-postings.helper';
import { prismaClientDouble } from '../common/testing/prisma-double.spec-helper';
import { auditOver } from './alumni-doubles.spec-helper';
import {
  findVisiblePosting,
  listVisibleJobs,
} from './alumni-job-visibility.helper';
import {
  issueHandoff,
  readHandoffNotice,
  reportJobPosting,
} from './alumni-job-handoff.helper';
import { changePurposeConsent } from './alumni-communication-consent.helper';
import {
  enqueuePurposeMessage,
  runAlumniDispatchBatch,
} from './alumni-consent-dispatch.helper';
import {
  publishCommunityLink,
  readCommunitySpace,
} from './alumni-community-link.helper';
import {
  ADMITTED_PORTS,
  quietReceipt,
} from './governed-policies/governed-policy.spec-helper';

const T = '00000000-0000-4000-8000-000000000001';
const ORG = '00000000-0000-4000-8000-0000000000a1';
const OTHER_ORG = '00000000-0000-4000-8000-0000000000a2';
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
  'alumni_governed_policy_receipts',
  'alumni_cost_owner_approvals',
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
      programme_ids: ['p1'],
    }),
    viewerAlumniId: async () => ALUM,
    destinationHostPolicy: async () => ({
      allow_hosts: ['jobs.example.org'],
      deny_hosts: [],
    }),
    providerApproved: async () => true,
    deliver: jest.fn(async () => 'SENT' as const),
    ...portOverrides,
  };
  const deps: AlumniJcDeps = {
    prisma: prismaClientDouble(prisma),
    audit: auditOver(audit.logAwait),
    ports,
    policyPorts: ADMITTED_PORTS,
  };
  return {
    prisma,
    audit,
    ports,
    deps,
  };
}

const body = (): AlumniJobsCreatePostingDto => ({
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

const row = (over: Record<string, unknown> = {}) => ({
  id: POSTING,
  tenant_id: T,
  organization_id: ORG,
  poster_user_id: POSTER,
  poster_verified: true,
  title: 'Junior accountant',
  company: 'Acme Ltd',
  description: 'Bookkeeping and reconciliation.',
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
const viewer = { tenantId: T, userId: VIEWER };
const pipe = new ValidationPipe({
  whitelist: true,
  forbidNonWhitelisted: true,
});

describe('feature 47 requirement rows: jobs', () => {
  it('BP-BLUEPRINT-0720-001 FR-001 the belt-and-braces filter hides unverified, unmoderated and expired rows even if the store returns them', async () => {
    const { deps, prisma } = setup();
    prisma.alumni_job_postings.findMany.mockResolvedValue([
      row({ id: 'good' }),
      row({ id: 'unverified', poster_verified: false }),
      row({ id: 'pending', moderation_state: 'PENDING' }),
      row({ id: 'expired', expires_at: new Date('2026-11-01T00:00:00Z') }),
      row({ id: 'badurl', destination_result: 'DENIED' }),
      row({ id: 'wrongyear', audience_graduation_years: [2001] }),
    ]);
    const page = await listVisibleJobs(deps, viewer, {}, NOW);
    expect(page.items.map((i) => i.id)).toEqual(['good']);
  });

  it('BP-BLUEPRINT-0720-001 FR-001 audience is derived on the server: a viewer-supplied year only narrows the school-and-audience predicate', async () => {
    const { deps, prisma } = setup();
    await listVisibleJobs(deps, viewer, { graduation_year: 2001 }, NOW);
    const and = prisma.alumni_job_postings.findMany.mock.calls[0][0].where.AND;
    expect(and[0].OR).toEqual([
      { audience_graduation_years: { has: 2018 } },
      { audience_programme_ids: { hasSome: ['p1'] } },
    ]);
    expect(and[0].organization_id).toBe(ORG);
    expect(and[1]).toEqual({ audience_graduation_years: { has: 2001 } });
  });

  it('BP-BLUEPRINT-0720-001 FR-001 a viewer with no audience fact matches nothing and a wrong-leaf direct link is 404', async () => {
    const { deps, prisma } = setup({
      viewerAudience: async () => ({
        organization_id: ORG,
        graduation_year: null,
        programme_ids: [],
      }),
    });
    await listVisibleJobs(deps, viewer, {}, NOW);
    expect(
      prisma.alumni_job_postings.findMany.mock.calls[0][0].where.AND[0].OR,
    ).toEqual([{ id: { in: [] } }]);
    const ok = setup();
    ok.prisma.alumni_job_postings.findFirst.mockResolvedValue(
      row({ organization_id: OTHER_ORG }),
    );
    await expect(
      findVisiblePosting(ok.deps, viewer, POSTING, NOW),
    ).rejects.toMatchObject(code('ALUMNI.JOB.NOT_FOUND'));
    expect(
      ok.prisma.alumni_job_postings.findFirst.mock.calls[0][0].where,
    ).toMatchObject({ tenant_id: T, organization_id: ORG });
  });

  it('BP-BLUEPRINT-0720-001 FR-001 posting is leaf-scoped: the capability is checked on the target school and a past expiry or empty audience writes nothing', async () => {
    const seen: string[] = [];
    const { deps, prisma } = setup({
      hasCapability: async (_t, _u, org) => {
        seen.push(org);
        return org === ORG;
      },
    });
    await expect(
      createJobPosting(
        deps,
        poster,
        { ...body(), organization_id: OTHER_ORG },
        NOW,
      ),
    ).rejects.toMatchObject(code('ALUMNI.CAPABILITY.DENIED'));
    expect(seen).toEqual([OTHER_ORG]);
    await expect(
      createJobPosting(
        deps,
        poster,
        { ...body(), expires_at: '2026-11-01T00:00:00Z' },
        NOW,
      ),
    ).rejects.toMatchObject(code('ALUMNI.JOB.EXPIRY_INVALID'));
    await expect(
      createJobPosting(
        deps,
        poster,
        { ...body(), audience_graduation_years: [] },
        NOW,
      ),
    ).rejects.toBeDefined();
    expect(prisma.alumni_job_postings.create).not.toHaveBeenCalled();
  });

  it('BP-BLUEPRINT-0720-001 FR-002 every qualification, safety or hiring claim key is refused and the optional-feature label cannot activate the capability', async () => {
    const { deps, prisma } = setup();
    for (const key of FORBIDDEN_CLAIM_KEYS) {
      await expect(
        createJobPosting(
          deps,
          poster,
          { ...body(), [key]: true } as AlumniJobsCreatePostingDto,
          NOW,
        ),
      ).rejects.toMatchObject(code('ALUMNI.JOB.CLAIM_REFUSED'));
    }
    const off = setup({ flagEnabled: async () => false });
    await expect(
      createJobPosting(off.deps, poster, body(), NOW),
    ).rejects.toMatchObject(code('RELEASE.OPERATION.DISABLED'));
    await expect(
      listVisibleJobs(off.deps, viewer, {}, NOW),
    ).rejects.toMatchObject(code('RELEASE.OPERATION.DISABLED'));
    expect(prisma.alumni_job_postings.create).not.toHaveBeenCalled();
    expect(off.prisma.alumni_job_postings.findMany).not.toHaveBeenCalled();
  });

  it('BP-BLUEPRINT-0720-001 FR-002 a discovery item carries the no-hiring-promise disclaimer and no claim field', async () => {
    const { deps, prisma } = setup();
    prisma.alumni_job_postings.findMany.mockResolvedValue([row()]);
    const [item] = (await listVisibleJobs(deps, viewer, {}, NOW)).items;
    expect(item.disclaimer).toEqual(expect.any(String));
    expect(item.disclaimer.length).toBeGreaterThan(20);
    expect(Object.keys(item).sort()).toEqual([
      'abuse_report_route',
      'company',
      'description',
      'disclaimer',
      'expires_at',
      'id',
      'title',
    ]);
  });

  it('BP-BLUEPRINT-0721-001 FR-003 posting bounds a minimum title, company and description at the DTO and refuses a non-https or unlisted destination', async () => {
    for (const bad of [{ title: '' }, { company: '' }, { description: 'x' }]) {
      await expect(
        pipe.transform(
          { ...body(), ...bad },
          { type: 'body', metatype: AlumniJobsCreatePostingDto },
        ),
      ).rejects.toMatchObject({ status: 400 });
    }
    const { deps, prisma } = setup();
    await expect(
      createJobPosting(
        deps,
        poster,
        { ...body(), destination_url: 'http://jobs.example.org/a' },
        NOW,
      ),
    ).rejects.toMatchObject(code('ALUMNI.JOB.DESTINATION_INVALID'));
    await expect(
      createJobPosting(
        deps,
        poster,
        { ...body(), destination_url: 'https://evil.example.net/a' },
        NOW,
      ),
    ).rejects.toMatchObject(code('ALUMNI.JOB.DESTINATION_INVALID'));
    const none = setup({ destinationHostPolicy: async () => null });
    await expect(
      createJobPosting(none.deps, poster, body(), NOW),
    ).rejects.toMatchObject(code('ALUMNI.JOB.DESTINATION_INVALID'));
    expect(prisma.alumni_job_postings.create).not.toHaveBeenCalled();
    expect(none.prisma.alumni_job_postings.create).not.toHaveBeenCalled();
  });

  it('BP-BLUEPRINT-0721-001 FR-003 the hand-off notice names the external identity, data and employer-access boundary and the posting is abuse-reportable', async () => {
    const { deps, prisma } = setup();
    prisma.alumni_job_postings.findFirst.mockResolvedValue(row());
    const n = await readHandoffNotice(deps, viewer, POSTING, NOW);
    expect(n.notice.external_identity_boundary).toMatch(/employer/);
    expect(n.notice.data_boundary).toMatch(/no CV/);
    expect(n.notice.employer_access_boundary).toMatch(/employer/);
    expect(n.destination_host).toBe('jobs.example.org');
    prisma.alumni_job_postings.findMany.mockResolvedValue([row()]);
    const [item] = (await listVisibleJobs(deps, viewer, {}, NOW)).items;
    expect(item.abuse_report_route).toBe(`/alumni/jobs/${POSTING}/reports`);
    const reported = await reportJobPosting(
      deps,
      viewer,
      POSTING,
      { intent_id: INTENT, reason: 'looks like a scam' },
      NOW,
    );
    expect(reported.posting_id).toBe(POSTING);
    expect(
      prisma.alumni_job_reports.create.mock.calls[0][0].data,
    ).toMatchObject({
      tenant_id: T,
      organization_id: ORG,
      posting_id: POSTING,
    });
    prisma.alumni_job_postings.findFirst.mockResolvedValue(
      row({ expires_at: NOW }),
    );
    await expect(
      readHandoffNotice(deps, viewer, POSTING, NOW),
    ).rejects.toMatchObject(code('ALUMNI.JOB.NOT_FOUND'));
  });

  it('BP-BLUEPRINT-0721-001 FR-004 every CV or application key is refused at create and at hand-off and no status is claimed', async () => {
    const { deps, prisma } = setup();
    for (const key of FORBIDDEN_APPLICATION_KEYS) {
      await expect(
        createJobPosting(
          deps,
          poster,
          { ...body(), [key]: 'x' } as AlumniJobsCreatePostingDto,
          NOW,
        ),
      ).rejects.toMatchObject(code('ALUMNI.APPLICATION.UNSUPPORTED'));
      await expect(
        issueHandoff(
          deps,
          viewer,
          POSTING,
          { intent_id: INTENT, [key]: { nested: 1 } } as never,
          NOW,
        ),
      ).rejects.toMatchObject(code('ALUMNI.APPLICATION.UNSUPPORTED'));
    }
    expect(prisma.alumni_job_postings.create).not.toHaveBeenCalled();
    expect(prisma.alumni_job_handoffs.create).not.toHaveBeenCalled();
    prisma.alumni_job_postings.findFirst.mockResolvedValue(row());
    const n = await readHandoffNotice(deps, viewer, POSTING, NOW);
    expect(n).toMatchObject({ collects_cv: false, tracks_application: false });
    expect(JSON.stringify(n)).not.toMatch(/application_status/);
  });
});

describe('feature 47 requirement rows: newsletters and consent', () => {
  const dispatch = (over: Record<string, unknown> = {}) => ({
    id: 'd1',
    alumni_id: ALUM,
    consent_id: 'c1',
    newsletter_id: 'n1',
    purpose: 'NEWSLETTER',
    channel: 'EMAIL',
    urgent: false,
    emergency_authorized_by: null,
    ...over,
  });
  const consent = (over: Record<string, unknown> = {}) => ({
    id: 'c1',
    purpose: 'NEWSLETTER',
    channel: 'EMAIL',
    max_per_period: 2,
    period: 'MONTH',
    withdrawn_at: null,
    ...over,
  });
  const quiet = quietReceipt(22 * 60, 6 * 60);
  const job = { tenantId: T, organizationId: ORG, approverUserId: MOD };

  function arrange(
    d: Record<string, unknown>,
    c: Record<string, unknown> | null,
    extra: { sent?: number; status?: string } = {},
  ) {
    const s = setup();
    s.prisma.alumni_newsletter_dispatches.findMany.mockResolvedValue([d]);
    s.prisma.alumni_newsletter_dispatches.count.mockResolvedValue(
      extra.sent ?? 0,
    );
    s.prisma.alumni_purpose_consents.findFirst.mockResolvedValue(c);
    s.prisma.alumni_newsletters.findFirst.mockResolvedValue({
      status: extra.status ?? 'APPROVED',
    });
    s.prisma.alumni_governed_policy_receipts.findFirst.mockResolvedValue(quiet);
    return s;
  }
  const droppedReason = (s: ReturnType<typeof setup>) =>
    s.prisma.alumni_newsletter_dispatches.updateMany.mock.calls.find(
      (c) => c[0].data.status === 'DROPPED',
    )?.[0].data.dropped_reason;

  it('BP-BLUEPRINT-0722-001 FR-005 dispatch re-checks frequency, approved content and purpose at send time, and sends a current in-bound message once', async () => {
    const capped = arrange(dispatch(), consent(), { sent: 2 });
    expect(await runAlumniDispatchBatch(capped.deps, job, NOW)).toMatchObject({
      sent: 0,
      dropped: 1,
    });
    expect(droppedReason(capped)).toBe('frequency_cap');
    expect(capped.ports.deliver).not.toHaveBeenCalled();

    const unapproved = arrange(dispatch(), consent(), { status: 'DRAFT' });
    await runAlumniDispatchBatch(unapproved.deps, job, NOW);
    expect(droppedReason(unapproved)).toBe('content_not_approved');

    const wrongPurpose = arrange(
      dispatch(),
      consent({ purpose: 'EVENT_REMINDER' }),
    );
    await runAlumniDispatchBatch(wrongPurpose.deps, job, NOW);
    expect(droppedReason(wrongPurpose)).toBe('purpose_mismatch');

    const ok = arrange(dispatch(), consent(), { sent: 1 });
    expect(await runAlumniDispatchBatch(ok.deps, job, NOW)).toMatchObject({
      sent: 1,
      dropped: 0,
    });
    expect(ok.ports.deliver).toHaveBeenCalledTimes(1);
  });

  it('BP-BLUEPRINT-0722-001 FR-005 every consent and dispatch read is tenant and school scoped and newsletter content is a closed approved-kind set', async () => {
    const s = arrange(dispatch(), consent());
    await runAlumniDispatchBatch(s.deps, job, NOW);
    for (const m of [
      s.prisma.alumni_newsletter_dispatches.findMany,
      s.prisma.alumni_purpose_consents.findFirst,
      s.prisma.alumni_newsletters.findFirst,
    ]) {
      expect(m.mock.calls[0][0].where).toMatchObject({
        tenant_id: T,
        organization_id: ORG,
      });
    }
    const ok = {
      intent_id: INTENT,
      organization_id: ORG,
      title: 'November news',
      items: [{ kind: 'EVENT', body: 'Homecoming on Saturday' }],
    };
    await expect(
      pipe.transform(ok, {
        type: 'body',
        metatype: AlumniNewsletterComposeDto,
      }),
    ).resolves.toBeDefined();
    await expect(
      pipe.transform(
        { ...ok, items: [{ kind: 'ADVERTISEMENT', body: 'Buy now' }] },
        { type: 'body', metatype: AlumniNewsletterComposeDto },
      ),
    ).rejects.toMatchObject({ status: 400 });
  });

  it('BP-BLUEPRINT-0722-001 FR-006 withdrawal before dispatch drops the stale message and leaves event and alumni history untouched', async () => {
    const withdrawn = arrange(
      dispatch(),
      consent({ withdrawn_at: new Date('2026-11-10T11:00:00Z') }),
    );
    expect(
      await runAlumniDispatchBatch(withdrawn.deps, job, NOW),
    ).toMatchObject({ sent: 0, dropped: 1 });
    expect(droppedReason(withdrawn)).toBe('consent_withdrawn');
    const gone = arrange(dispatch(), null);
    await runAlumniDispatchBatch(gone.deps, job, NOW);
    expect(droppedReason(gone)).toBe('consent_missing');
    for (const s of [withdrawn, gone]) {
      expect(s.ports.deliver).not.toHaveBeenCalled();
      expect(
        s.prisma.alumni_event_registrations.updateMany,
      ).not.toHaveBeenCalled();
      expect(s.prisma.alumni_event_registrations.create).not.toHaveBeenCalled();
      expect(s.prisma.alumni.updateMany).not.toHaveBeenCalled();
      expect(s.audit.logAwait).toHaveBeenCalledWith(
        expect.objectContaining({
          resourceType: 'alumni.dispatch.dropped',
          userId: MOD,
        }),
        expect.anything(),
      );
    }
  });

  it('BP-BLUEPRINT-0722-001 FR-006 withdrawing one purpose and channel touches only that consent row, scoped to the alumnus', async () => {
    const { deps, prisma } = setup();
    prisma.alumni_purpose_consents.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: 'c1', max_per_period: 1, period: 'MONTH' });
    await changePurposeConsent(
      deps,
      viewer,
      'NEWSLETTER',
      { intent_id: INTENT, channel: 'EMAIL', granted: false },
      NOW,
    );
    expect(
      prisma.alumni_purpose_consents.findFirst.mock.calls[1][0].where,
    ).toMatchObject({
      tenant_id: T,
      alumni_id: ALUM,
      purpose: 'NEWSLETTER',
      channel: 'EMAIL',
      withdrawn_at: null,
    });
    const call = prisma.alumni_purpose_consents.updateMany.mock.calls[0][0];
    expect(call.where).toMatchObject({
      tenant_id: T,
      alumni_id: ALUM,
      id: 'c1',
      withdrawn_at: null,
    });
    expect(call.data).toEqual({ withdrawn_at: NOW });
    expect(prisma.alumni_event_registrations.updateMany).not.toHaveBeenCalled();
  });

  it('BP-BLUEPRINT-0723-001 FR-007 a reminder opt-in cannot authorize fundraising and quiet hours bind ordinary purposes but not an authorized emergency', async () => {
    const fund = arrange(
      dispatch({ purpose: 'FUNDRAISING', newsletter_id: null }),
      consent({ purpose: 'EVENT_REMINDER' }),
    );
    await runAlumniDispatchBatch(fund.deps, job, NOW);
    expect(droppedReason(fund)).toBe('purpose_mismatch');
    expect(fund.ports.deliver).not.toHaveBeenCalled();

    const night = new Date('2026-11-10T23:30:00Z');
    const remind = arrange(
      dispatch({ purpose: 'EVENT_REMINDER', newsletter_id: null }),
      consent({ purpose: 'EVENT_REMINDER' }),
    );
    await runAlumniDispatchBatch(remind.deps, job, night);
    expect(droppedReason(remind)).toBe('quiet_hours');

    const emergency = arrange(
      dispatch({
        purpose: 'EMERGENCY',
        urgent: true,
        newsletter_id: null,
        emergency_authorized_by: MOD,
      }),
      consent({ purpose: 'EMERGENCY' }),
    );
    expect(
      await runAlumniDispatchBatch(emergency.deps, job, night),
    ).toMatchObject({ sent: 1 });
    const unauthorized = arrange(
      dispatch({ purpose: 'EMERGENCY', urgent: true, newsletter_id: null }),
      consent({ purpose: 'EMERGENCY' }),
    );
    await runAlumniDispatchBatch(unauthorized.deps, job, night);
    expect(droppedReason(unauthorized)).toBe('urgent_without_emergency');
  });

  it('BP-BLUEPRINT-0723-001 FR-007 a paid channel needs a cost-owner approval for exactly this school, purpose and channel and emergency authority is a distinct capability', async () => {
    const caps: string[] = [];
    const { deps, prisma, audit } = setup({
      hasCapability: async (_t, _u, _o, c) => {
        caps.push(c);
        return c === 'alumni.comms.emergency';
      },
    });
    const input = {
      organization_id: ORG,
      channel: 'SMS' as const,
      reference_id: 'r1',
      alumni_ids: [ALUM],
    };
    // The governed decision points at an approval row the table no longer yields.
    const decision = { operation: 'COST_APPROVE', target_id: 'a1' };
    prisma.alumni_governed_policy_receipts.findFirst.mockResolvedValue(
      decision,
    );
    await expect(
      enqueuePurposeMessage(
        deps,
        poster,
        { ...input, purpose: 'FUNDRAISING', urgent: false },
        NOW,
      ),
    ).rejects.toMatchObject(code('ALUMNI.COMMS.COST_APPROVAL_REQUIRED'));
    expect(
      prisma.alumni_governed_policy_receipts.findFirst.mock.calls[0][0].where,
    ).toMatchObject({
      tenant_id: T,
      organization_id: ORG,
      stream: 'cost:FUNDRAISING:SMS',
    });
    expect(
      prisma.alumni_cost_owner_approvals.findFirst.mock.calls[0][0].where,
    ).toMatchObject({
      tenant_id: T,
      organization_id: ORG,
      purpose: 'FUNDRAISING',
      channel: 'SMS',
      revoked_at: null,
    });
    const ok = setup({
      hasCapability: async (_t, _u, _o, c) => c === 'alumni.comms.emergency',
    });
    ok.prisma.alumni_governed_policy_receipts.findFirst.mockResolvedValue(
      decision,
    );
    ok.prisma.alumni_cost_owner_approvals.findFirst.mockResolvedValue({
      id: 'a1',
    });
    ok.prisma.alumni.findMany.mockResolvedValue([{ id: ALUM }]);
    ok.prisma.alumni_purpose_consents.findMany.mockResolvedValue([
      { id: 'c1', alumni_id: ALUM },
    ]);
    await enqueuePurposeMessage(
      ok.deps,
      poster,
      { ...input, purpose: 'EMERGENCY', urgent: true },
      NOW,
    );
    const rows =
      ok.prisma.alumni_newsletter_dispatches.createMany.mock.calls[0][0].data;
    expect(rows[0]).toMatchObject({
      purpose: 'EMERGENCY',
      urgent: true,
      emergency_authorized_by: POSTER,
      status: 'QUEUED',
    });
    const blocked = setup({ hasCapability: async () => false });
    await expect(
      enqueuePurposeMessage(
        blocked.deps,
        poster,
        { ...input, channel: 'EMAIL', purpose: 'EMERGENCY', urgent: true },
        NOW,
      ),
    ).rejects.toMatchObject(code('ALUMNI.COMMS.EMERGENCY_REQUIRED'));
    expect(audit.logAwait).not.toHaveBeenCalled();
    expect(caps).toEqual([]);
  });
});

describe('feature 47 requirement rows: community', () => {
  const link = {
    intent_id: INTENT,
    organization_id: ORG,
    provider_label: 'LinkedIn',
    title: 'Alumni group',
    url: 'https://www.linkedin.com/groups/1',
    owner_principal_id: MOD,
    privacy_notice_ref: 'notice/p1',
    moderation_notice_ref: 'notice/m1',
    exit_path: 'Leave group in settings',
  };
  const binding = (over: Record<string, unknown> = {}) => ({
    service_ref: 'svc-09',
    moderated_service_accepted: true,
    media_grants_bound: true,
    moderation_staffed: true,
    ...over,
  });

  it('BP-BLUEPRINT-0724-001 FR-008 forum and gallery stay unavailable unless a moderated service is accepted and staffed, and gallery also needs media grants', async () => {
    const cases: Array<
      [string, Record<string, unknown> | null, 'news' | 'forum' | 'gallery']
    > = [
      ['no binding', null, 'forum'],
      [
        'service not accepted',
        binding({ moderated_service_accepted: false }),
        'forum',
      ],
      [
        'moderation not staffed',
        binding({ moderation_staffed: false }),
        'news',
      ],
      ['no media grants', binding({ media_grants_bound: false }), 'gallery'],
    ];
    for (const [, b, space] of cases) {
      const { deps } = setup({ forumBinding: async () => b as never });
      await expect(
        readCommunitySpace(deps, viewer, space),
      ).rejects.toMatchObject(code('ALUMNI.COMMUNITY.SPACE_UNAVAILABLE'));
    }
    const { deps } = setup({ forumBinding: async () => binding() as never });
    for (const space of ['news', 'forum', 'gallery'] as const) {
      await expect(
        readCommunitySpace(deps, viewer, space),
      ).resolves.toMatchObject({
        available: true,
        moderated_service_ref: 'svc-09',
      });
    }
  });

  it('BP-BLUEPRINT-0725-001 FR-009 each missing owner, notice, exit or https url refuses publication and nothing is written', async () => {
    for (const [field, missing] of [
      ['owner_principal_id', 'owner'],
      ['privacy_notice_ref', 'privacy_notice'],
      ['moderation_notice_ref', 'moderation_notice'],
      ['exit_path', 'exit_path'],
      ['url', 'url_not_https'],
    ] as const) {
      const { deps, prisma } = setup();
      prisma.user_roles.findFirst.mockResolvedValue({ id: 'r' });
      const bad = {
        ...link,
        [field]: field === 'url' ? 'http://example.org/x' : '  ',
      };
      await expect(
        publishCommunityLink(deps, poster, bad),
      ).rejects.toMatchObject({
        response: expect.objectContaining({
          code: 'ALUMNI.COMMUNITY.LINK_INCOMPLETE',
          details: expect.objectContaining({ missing: [missing] }),
        }),
      });
      expect(prisma.alumni_community_links.create).not.toHaveBeenCalled();
    }
  });

  it('BP-BLUEPRINT-0725-001 FR-009 an owner outside the tenant and school is refused and a candidate provider brand is published only with the no-endorsement disclaimer', async () => {
    const lonely = setup();
    await expect(
      publishCommunityLink(lonely.deps, poster, link),
    ).rejects.toMatchObject(code('ALUMNI.COMMUNITY.LINK_INCOMPLETE'));
    expect(
      lonely.prisma.user_roles.findFirst.mock.calls[0][0].where,
    ).toMatchObject({
      user_id: MOD,
      tenant_id: T,
      OR: [{ organization_id: ORG }, { organization_id: null }],
    });
    for (const label of ['Facebook', 'LinkedIn', 'WhatsApp']) {
      const { deps, prisma } = setup();
      prisma.user_roles.findFirst.mockResolvedValue({ id: 'r' });
      const out = await publishCommunityLink(deps, poster, {
        ...link,
        provider_label: label,
      });
      expect(out.provider_label).toBe(label);
      expect(out.disclaimer).toContain('does not vouch');
      expect(Object.keys(out)).not.toEqual(
        expect.arrayContaining(['safe', 'verified', 'endorsed']),
      );
      expect(
        prisma.alumni_community_links.create.mock.calls[0][0].data,
      ).toMatchObject({
        tenant_id: T,
        organization_id: ORG,
        state: 'PUBLISHED',
      });
    }
    const denied = setup({ hasCapability: async () => false });
    await expect(
      publishCommunityLink(denied.deps, poster, link),
    ).rejects.toMatchObject(code('ALUMNI.CAPABILITY.DENIED'));
  });
});
