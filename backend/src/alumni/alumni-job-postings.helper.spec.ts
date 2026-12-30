import { DomainException } from '../common/errors';
import {
  alumniIntentDigest,
  UNCONFIGURED_ALUMNI_JOBS_COMMUNITY_PORTS,
  type AlumniJcDeps,
} from './alumni-jobs-community.ports';
import {
  createJobPosting,
  moderateJobPosting,
  projectPostingForStaff,
} from './alumni-job-postings.helper';
import type { AlumniJobsCreatePostingDto } from './dto/alumni-jobs-community.dto';

jest.mock('../common/ssrf-guard', () => ({
  assertSafeFetchUrl: jest.fn().mockResolvedValue(undefined),
}));

const T = '00000000-0000-4000-8000-000000000001';
const ORG = '00000000-0000-4000-8000-0000000000a1';
const POSTER = '00000000-0000-4000-8000-0000000000b1';
const MOD = '00000000-0000-4000-8000-0000000000b2';
const INTENT = '00000000-0000-4000-8000-0000000000d1';
const POSTING = '00000000-0000-4000-8000-0000000000e1';
const NOW = new Date('2026-11-10T12:00:00Z');
const moderator = { tenantId: T, userId: MOD };

function setup(portOverrides: Record<string, unknown> = {}) {
  const prisma = {
    alumni_job_postings: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn(async ({ data }) => ({
        id: POSTING,
        version: 1,
        created_at: NOW,
        ...data,
      })),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    alumni_job_destination_validations: {
      create: jest.fn().mockResolvedValue({ id: 'v1', result: 'VALID' }),
    },
    alumni_job_moderation_decisions: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn().mockResolvedValue({}),
    },
    $transaction: jest.fn(),
  };
  prisma.$transaction.mockImplementation(
    async (cb: (tx: typeof prisma) => unknown) => cb(prisma),
  );
  const audit = { logAwait: jest.fn().mockResolvedValue(undefined) };
  const ports = {
    ...UNCONFIGURED_ALUMNI_JOBS_COMMUNITY_PORTS,
    flagEnabled: async () => true,
    hasCapability: async () => true,
    posterVerified: async () => true,
    destinationHostPolicy: async () => ({
      allow_hosts: ['jobs.example.org'],
      deny_hosts: [],
    }),
    ...portOverrides,
  };
  return {
    prisma,
    audit,
    deps: { prisma, audit, ports } as unknown as AlumniJcDeps,
  };
}

const createBody = (over: Record<string, unknown> = {}) =>
  ({
    intent_id: INTENT,
    organization_id: ORG,
    title: 'Accountant',
    company: 'Acme',
    description: 'Bookkeeping role description.',
    destination_url: 'https://jobs.example.org/apply/1',
    audience_graduation_years: [2018],
    audience_programme_ids: [],
    expires_at: '2026-12-01T00:00:00Z',
    ...over,
  }) as AlumniJobsCreatePostingDto;

const posting = (over: Record<string, unknown> = {}) => ({
  id: POSTING,
  tenant_id: T,
  organization_id: ORG,
  poster_user_id: POSTER,
  moderation_state: 'PENDING',
  destination_url: 'https://jobs.example.org/apply/1',
  destination_result: 'VALID',
  version: 4,
  ...over,
});

const modBody = (over: Record<string, unknown> = {}) =>
  ({
    intent_id: INTENT,
    decision: 'APPROVED',
    reason: 'looks fine',
    expected_version: 4,
    ...over,
  }) as never;

const codeOf = async (promise: Promise<unknown>) => {
  try {
    await promise;
  } catch (e) {
    if (e instanceof DomainException)
      return (e.getResponse() as { code: string }).code;
    throw e;
  }
  throw new Error('expected a refusal');
};

describe('createJobPosting refusals', () => {
  const poster = { tenantId: T, userId: POSTER };

  it('refuses an unverified poster, a past expiry and an empty audience without writing', async () => {
    const unverified = setup({ posterVerified: async () => false });
    expect(
      await codeOf(
        createJobPosting(unverified.deps, poster, createBody(), NOW),
      ),
    ).toBe('ALUMNI.JOB.POSTER_UNVERIFIED');
    const ok = setup();
    expect(
      await codeOf(
        createJobPosting(
          ok.deps,
          poster,
          createBody({ expires_at: '2026-01-01T00:00:00Z' }),
          NOW,
        ),
      ),
    ).toBe('ALUMNI.JOB.EXPIRY_INVALID');
    expect(
      await codeOf(
        createJobPosting(
          ok.deps,
          poster,
          createBody({ audience_graduation_years: [] }),
          NOW,
        ),
      ),
    ).toBe('VALIDATION.FIELD_REQUIRED');
    expect(ok.prisma.alumni_job_postings.create).not.toHaveBeenCalled();
  });

  it('refuses a destination outside the school host policy and records nothing', async () => {
    const s = setup();
    expect(
      await codeOf(
        createJobPosting(
          s.deps,
          poster,
          createBody({ destination_url: 'https://evil.example.net/x' }),
          NOW,
        ),
      ),
    ).toBe('ALUMNI.JOB.DESTINATION_INVALID');
    expect(s.prisma.$transaction).not.toHaveBeenCalled();
  });

  it('replays the original posting for an identical intent and refuses a different body', async () => {
    const s = setup();
    const body = createBody();
    const digest = alumniIntentDigest('alumni.job.post', poster, null, body);
    s.prisma.alumni_job_postings.findFirst.mockResolvedValue({
      ...posting(),
      title: 'Accountant',
      company: 'Acme',
      expires_at: new Date('2026-12-01T00:00:00Z'),
      intent_digest: digest,
    });
    expect((await createJobPosting(s.deps, poster, body, NOW)).id).toBe(
      POSTING,
    );
    expect(s.prisma.alumni_job_postings.create).not.toHaveBeenCalled();
    s.prisma.alumni_job_postings.findFirst.mockResolvedValue({
      ...posting(),
      intent_digest: 'other',
    });
    await expect(
      createJobPosting(s.deps, poster, body, NOW),
    ).rejects.toMatchObject({ status: 409 });
  });
});

describe('moderateJobPosting', () => {
  it('refuses an unknown posting, scoped to the tenant', async () => {
    const s = setup();
    expect(
      await codeOf(
        moderateJobPosting(s.deps, moderator, POSTING, modBody(), NOW),
      ),
    ).toBe('ALUMNI.JOB.NOT_FOUND');
    expect(s.prisma.alumni_job_postings.findFirst).toHaveBeenCalledWith({
      where: { id: POSTING, tenant_id: T },
    });
  });

  it('checks moderator capability in the posting organization', async () => {
    const hasCapability = jest.fn().mockResolvedValue(false);
    const s = setup({ hasCapability });
    s.prisma.alumni_job_postings.findFirst.mockResolvedValue(posting());
    await expect(
      moderateJobPosting(s.deps, moderator, POSTING, modBody(), NOW),
    ).rejects.toBeInstanceOf(DomainException);
    expect(hasCapability).toHaveBeenCalledWith(
      T,
      MOD,
      ORG,
      'alumni.job.moderate',
    );
  });

  it('approves under a scoped compare-and-set after re-validating the destination, with audit', async () => {
    const s = setup();
    s.prisma.alumni_job_postings.findFirst.mockResolvedValue(posting());
    const out = await moderateJobPosting(
      s.deps,
      moderator,
      POSTING,
      modBody(),
      NOW,
    );
    expect(out).toEqual({
      posting_id: POSTING,
      decision: 'APPROVED',
      version: 5,
    });
    expect(s.prisma.alumni_job_postings.updateMany).toHaveBeenCalledWith({
      where: { id: POSTING, tenant_id: T, organization_id: ORG, version: 4 },
      data: expect.objectContaining({
        moderation_state: 'APPROVED',
        destination_result: 'VALID',
        version: { increment: 1 },
      }),
    });
    expect(
      s.prisma.alumni_job_moderation_decisions.create,
    ).toHaveBeenCalledWith({
      data: expect.objectContaining({
        tenant_id: T,
        organization_id: ORG,
        moderator_user_id: MOD,
        posting_version: 4,
      }),
    });
    expect(s.audit.logAwait).toHaveBeenCalledWith(
      expect.objectContaining({ resourceType: 'alumni.job.moderated' }),
      expect.anything(),
    );
  });

  it('refuses approval when the stored destination no longer passes, writing nothing', async () => {
    const s = setup();
    s.prisma.alumni_job_postings.findFirst.mockResolvedValue(
      posting({ destination_url: 'https://swapped.example.net/x' }),
    );
    expect(
      await codeOf(
        moderateJobPosting(s.deps, moderator, POSTING, modBody(), NOW),
      ),
    ).toBe('ALUMNI.JOB.DESTINATION_INVALID');
    expect(s.prisma.$transaction).not.toHaveBeenCalled();
  });

  it('a rejection does not re-check the destination and keeps its stored result', async () => {
    const s = setup();
    s.prisma.alumni_job_postings.findFirst.mockResolvedValue(
      posting({
        destination_url: 'https://swapped.example.net/x',
        destination_result: 'DENIED',
      }),
    );
    const out = await moderateJobPosting(
      s.deps,
      moderator,
      POSTING,
      modBody({ decision: 'REJECTED' }),
      NOW,
    );
    expect(out.decision).toBe('REJECTED');
    expect(
      s.prisma.alumni_job_postings.updateMany.mock.calls[0][0].data
        .destination_result,
    ).toBe('DENIED');
  });

  it('replays a recorded decision and refuses the same intent with a different decision', async () => {
    const s = setup();
    s.prisma.alumni_job_postings.findFirst.mockResolvedValue(posting());
    const digest = alumniIntentDigest(
      'alumni.job.moderate',
      moderator,
      POSTING,
      modBody(),
    );
    s.prisma.alumni_job_moderation_decisions.findFirst.mockResolvedValue({
      decision: 'APPROVED',
      posting_version: 4,
      intent_digest: digest,
    });
    expect(
      await moderateJobPosting(s.deps, moderator, POSTING, modBody(), NOW),
    ).toEqual({
      posting_id: POSTING,
      decision: 'APPROVED',
      version: 5,
    });
    expect(s.prisma.alumni_job_postings.updateMany).not.toHaveBeenCalled();
    await expect(
      moderateJobPosting(
        s.deps,
        moderator,
        POSTING,
        modBody({ decision: 'REJECTED' }),
        NOW,
      ),
    ).rejects.toMatchObject({ status: 409 });
  });
});

describe('projectPostingForStaff', () => {
  it('serialises expiry as ISO and exposes no destination or poster identity', () => {
    const out = projectPostingForStaff({
      id: 'p',
      organization_id: ORG,
      title: 't',
      company: 'c',
      moderation_state: 'PENDING',
      destination_result: 'VALID',
      expires_at: new Date('2026-12-01T00:00:00Z'),
      version: 1,
    });
    expect(out.expires_at).toBe('2026-12-01T00:00:00.000Z');
    expect(Object.keys(out)).not.toContain('destination_url');
  });
});
