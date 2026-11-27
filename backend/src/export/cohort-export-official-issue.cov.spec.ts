import { issueVerifiedDocument } from './cohort-export-official-issue.helper';
import {
  failExportJob,
  currentlyHoldsCapability,
} from './cohort-export-generation.helper';
import { sha256Hex } from './cohort-export-snapshot.helper';

jest.mock('./cohort-export-generation.helper', () => ({
  ...jest.requireActual('./cohort-export-generation.helper'),
  failExportJob: jest.fn().mockResolvedValue(undefined),
  currentlyHoldsCapability: jest.fn().mockResolvedValue(true),
}));

const bytes = Buffer.from('official-bytes');
const digest = sha256Hex(bytes);

function job(over: object = {}) {
  return {
    id: 'e1',
    tenant_id: 't1',
    organization_id: 'o1',
    requester_id: 'u1',
    purpose: 'REPORT_CARD',
    state: 'VERIFIED',
    official_document: true,
    artifact_digest: digest,
    row_limit: 10,
    artifact_row_count: 1,
    cohort_row_count: 1,
    completeness: 'COMPLETE',
    filters: {},
    cohort_digest: null,
    template_id: null,
    template_version: null,
    ...over,
  };
}

function build(
  j: unknown,
  readChunk: () => Promise<Buffer> = async () => bytes,
) {
  const prisma = {
    export_jobs: { findFirst: jest.fn().mockResolvedValue(j) },
    export_artifacts: {
      findFirst: jest
        .fn()
        .mockResolvedValue({ object_ref: 'ref', size_bytes: bytes.length }),
    },
    export_snapshot_members: {
      findMany: jest.fn().mockResolvedValue([{ source_id: 's1' }]),
    },
  };
  const deps = {
    prisma,
    policy: {
      forPurpose: jest.fn().mockReturnValue({ official_document: true }),
    },
    sources: [
      {
        purpose: 'REPORT_CARD',
        resultsPublished: jest.fn().mockResolvedValue(true),
      },
    ],
    store: { readChunk: jest.fn(readChunk) },
    grants: {},
    issuer: {
      currentKey: jest.fn().mockResolvedValue({ key_id: 'k1' }),
      sign: jest.fn(),
    },
  };
  return { prisma, deps };
}

describe('issueVerifiedDocument edge paths', () => {
  beforeEach(() => jest.clearAllMocks());

  it('is not issuable when no verified official job exists for the tenant', async () => {
    const { deps, prisma } = build(null);
    await expect(
      issueVerifiedDocument(deps as never, 't1', 'e1'),
    ).resolves.toEqual({ state: 'NOT_ISSUABLE' });
    expect(prisma.export_jobs.findFirst.mock.calls[0][0].where).toEqual({
      id: 'e1',
      tenant_id: 't1',
      state: 'VERIFIED',
      official_document: true,
    });
  });

  it('fails PURPOSE_DISABLED when there is no policy, no official policy or no source', async () => {
    const a = build(job());
    a.deps.policy.forPurpose.mockReturnValue(null);
    await expect(
      issueVerifiedDocument(a.deps as never, 't1', 'e1'),
    ).resolves.toEqual({ state: 'FAILED', reason: 'PURPOSE_DISABLED' });
    const b = build(job());
    b.deps.sources = [];
    await expect(
      issueVerifiedDocument(b.deps as never, 't1', 'e1'),
    ).resolves.toEqual({ state: 'FAILED', reason: 'PURPOSE_DISABLED' });
    expect(failExportJob).toHaveBeenCalledTimes(2);
    expect(currentlyHoldsCapability).not.toHaveBeenCalled();
  });

  it('keeps the document VERIFIED when the artifact bytes cannot be read', async () => {
    const { deps } = build(job(), async () => {
      throw new Error('store down');
    });
    await expect(
      issueVerifiedDocument(deps as never, 't1', 'e1'),
    ).resolves.toEqual({ state: 'VERIFIED', refusal: 'NOT_VERIFIED' });
    expect(failExportJob).not.toHaveBeenCalled();
  });

  it('fails ARTIFACT_MISMATCH when the stored bytes do not hash to the artifact digest', async () => {
    const { deps } = build(job(), async () => Buffer.from('tampered-bytes'));
    await expect(
      issueVerifiedDocument(deps as never, 't1', 'e1'),
    ).resolves.toEqual({ state: 'FAILED', reason: 'ARTIFACT_MISMATCH' });
  });

  it('fails ISSUE_BINDING_INCOMPLETE when the source digest or template is not bound', async () => {
    const { deps } = build(job());
    await expect(
      issueVerifiedDocument(deps as never, 't1', 'e1'),
    ).resolves.toEqual({ state: 'FAILED', reason: 'ISSUE_BINDING_INCOMPLETE' });
    expect(deps.issuer.sign).not.toHaveBeenCalled();
    expect(failExportJob).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ id: 'e1' }),
      'ISSUE_BINDING_INCOMPLETE',
    );
  });

  function boundJob(over: object = {}) {
    return job({
      cohort_digest: 'digest-1',
      template_id: 'tpl-1',
      template_version: '1',
      locale: 'en',
      ...over,
    });
  }

  it('stays VERIFIED when the issuer key is missing or the signer throws', async () => {
    const missing = build(boundJob());
    missing.deps.issuer.currentKey.mockResolvedValue(null);
    await expect(
      issueVerifiedDocument(missing.deps as never, 't1', 'e1'),
    ).resolves.toEqual({
      state: 'VERIFIED',
      refusal: 'ISSUER_KEY_MISSING',
    });
    const down = build(boundJob());
    down.deps.issuer.sign.mockRejectedValue(new Error('signer down'));
    await expect(
      issueVerifiedDocument(down.deps as never, 't1', 'e1'),
    ).resolves.toEqual({
      state: 'VERIFIED',
      refusal: 'SIGNER_UNAVAILABLE',
    });
  });

  it('fails when the superseded issue is missing or unchanged', async () => {
    const missingJob = boundJob({ supersedes_id: 'prior-1' });
    const missing = build(missingJob);
    missing.prisma.export_jobs.findFirst
      .mockReset()
      .mockResolvedValueOnce(missingJob)
      .mockResolvedValueOnce(null);
    await expect(
      issueVerifiedDocument(missing.deps as never, 't1', 'e1'),
    ).resolves.toEqual({
      state: 'FAILED',
      reason: 'SUPERSEDED_ISSUE_NOT_FOUND',
    });
    const same = build(boundJob({ supersedes_id: 'prior-1' }));
    same.prisma.export_jobs.findFirst
      .mockResolvedValueOnce(boundJob({ supersedes_id: 'prior-1' }))
      .mockResolvedValueOnce({ id: 'prior-1', artifact_digest: digest });
    await expect(
      issueVerifiedDocument(same.deps as never, 't1', 'e1'),
    ).resolves.toEqual({
      state: 'FAILED',
      reason: 'CORRECTION_UNCHANGED',
    });
  });

  it('issues a ready document and records a supersession audit', async () => {
    const { deps, prisma } = build(boundJob({ supersedes_id: 'prior-1' }));
    prisma.export_jobs.findFirst
      .mockResolvedValueOnce(boundJob({ supersedes_id: 'prior-1' }))
      .mockResolvedValueOnce({
        id: 'prior-1',
        artifact_digest: 'other-digest',
      });
    prisma.export_jobs.updateMany = jest.fn().mockResolvedValue({ count: 1 });
    const audits: object[] = [];
    prisma.audit_logs = {
      create: jest.fn(async ({ data }: { data: object }) => {
        audits.push(data);
        return data;
      }),
    };
    prisma.$transaction = jest.fn(async (fn: (tx: unknown) => unknown) =>
      fn(prisma),
    );
    deps.issuer.sign.mockResolvedValue({ signature_ref: 'sig-1' });
    const outcome = await issueVerifiedDocument(deps as never, 't1', 'e1');
    expect(outcome).toMatchObject({ state: 'READY', issuer_key_id: 'k1' });
    expect(audits).toHaveLength(2);
  });

  it('returns NOT_ISSUABLE when the verified row is no longer current', async () => {
    const { deps, prisma } = build(boundJob());
    prisma.export_jobs.updateMany = jest.fn().mockResolvedValue({ count: 0 });
    prisma.audit_logs = { create: jest.fn() };
    prisma.$transaction = jest.fn(async (fn: (tx: unknown) => unknown) =>
      fn(prisma),
    );
    deps.issuer.sign.mockResolvedValue({ signature_ref: 'sig-1' });
    await expect(
      issueVerifiedDocument(deps as never, 't1', 'e1'),
    ).resolves.toEqual({ state: 'NOT_ISSUABLE' });
  });
});
