import { ConflictException } from '@nestjs/common';
import { ErrorCode } from '../common/errors/error-codes';
import { CohortExportRetrievalService } from './cohort-export-retrieval.service';
import {
  decideRetrieval,
  grantReuseDecision,
  PROXY_CHUNK_BYTES,
  proxyMayServeNextChunk,
} from './cohort-export-retrieval.helper';
import {
  commitDisclosureAndGrant,
  loadRetrievalContext,
} from './cohort-export-retrieval-context.helper';

jest.mock('./cohort-export-retrieval.helper', () => ({
  ...jest.requireActual('./cohort-export-retrieval.helper'),
  decideRetrieval: jest.fn(),
  grantReuseDecision: jest.fn(),
  proxyMayServeNextChunk: jest.fn(),
}));
jest.mock('./cohort-export-retrieval-context.helper', () => ({
  ...jest.requireActual('./cohort-export-retrieval-context.helper'),
  loadRetrievalContext: jest.fn(),
  commitDisclosureAndGrant: jest.fn(),
  toGrantView: jest.fn((g: unknown) => ({ view: g })),
}));
jest.mock('./cohort-export-delivery.helper', () => ({
  toDeliveredRetrievalDto: jest.fn((x: unknown) => ({ delivered: x })),
}));

const T = 'tenant-1';
const A = 'actor-1';
const ORG = 'org-1';
const actor: any = {
  tenantId: T,
  actorId: A,
  roles: ['admin'],
  scope: { tenantWide: false, organizationIds: [ORG] },
};
const expires = new Date('2026-03-01T01:00:00Z');
const dto: any = {
  intent_id: 'i-1',
  purpose: 'ADMINISTRATIVE_REPORT',
  expected_digest: 'dg',
};
const allow = { ok: true, artifact_digest: 'art', grant_expires_at: expires };

function build() {
  const prisma: any = {
    export_retrievals: { findFirst: jest.fn().mockResolvedValue(null) },
  };
  const store = { readChunk: jest.fn() };
  const grants = {};
  return {
    prisma,
    store,
    svc: new CohortExportRetrievalService(
      prisma,
      store as never,
      grants as never,
    ),
  };
}
const ctx = (o: object = {}) => ({
  job: { id: 'e-1' },
  recipients: [],
  callerAuthorized: true,
  row: { id: 'e-1', organization_id: ORG },
  artifact: { object_ref: 'ref', size_bytes: PROXY_CHUNK_BYTES + 10 },
  ...o,
});

beforeEach(() => {
  jest.clearAllMocks();
  (loadRetrievalContext as jest.Mock).mockResolvedValue(ctx());
  (decideRetrieval as jest.Mock).mockReturnValue(allow);
  (grantReuseDecision as jest.Mock).mockReturnValue('NEW');
  (commitDisclosureAndGrant as jest.Mock).mockResolvedValue(undefined);
  (proxyMayServeNextChunk as jest.Mock).mockReturnValue(true);
});

describe('CohortExportRetrievalService.grant', () => {
  it('hides a denied retrieval as not found and never commits a grant', async () => {
    (decideRetrieval as jest.Mock).mockReturnValue({
      ok: false,
      denial: 'EXPIRED',
    });
    const { svc } = build();
    await expect(svc.grant(actor, 'e-1', dto)).rejects.toMatchObject({
      code: ErrorCode.EXPORT_NOT_FOUND,
    });
    expect(commitDisclosureAndGrant).not.toHaveBeenCalled();
  });

  it('hides an allowed decision whose row cannot be loaded', async () => {
    (loadRetrievalContext as jest.Mock).mockResolvedValue(ctx({ row: null }));
    const { svc } = build();
    await expect(svc.grant(actor, 'e-1', dto)).rejects.toMatchObject({
      code: ErrorCode.EXPORT_NOT_FOUND,
    });
  });

  it('asks the decision with the caller, purpose, digest and leaf authority', async () => {
    const { svc } = build();
    await svc.grant(actor, 'e-1', dto);
    expect((decideRetrieval as jest.Mock).mock.calls[0][2]).toMatchObject({
      caller_id: A,
      purpose: 'ADMINISTRATIVE_REPORT',
      expected_digest: 'dg',
      caller_scope_covers_leaf: true,
    });
  });

  it('commits the receipt and grant together and returns the delivered view', async () => {
    const { svc, prisma } = build();
    const out: any = await svc.grant(actor, 'e-1', dto);
    expect(prisma.export_retrievals.findFirst.mock.calls[0][0].where).toEqual({
      tenant_id: T,
      organization_id: ORG,
      intent_id: 'i-1',
    });
    const args = (commitDisclosureAndGrant as jest.Mock).mock.calls[0][1];
    expect(args).toMatchObject({
      actor,
      organizationId: ORG,
      exportId: 'e-1',
      supersededGrantId: null,
      purpose: 'ADMINISTRATIVE_REPORT',
      intentId: 'i-1',
      artifactDigest: 'art',
      expiresAt: expires,
    });
    expect(args.retrievalId).toMatch(/^[0-9a-f-]{36}$/);
    expect(out.delivered).toMatchObject({
      exportId: 'e-1',
      retrievalId: args.retrievalId,
      artifactDigest: 'art',
    });
  });

  it('supersedes an existing grant when reuse says to issue a new one', async () => {
    const { svc, prisma } = build();
    prisma.export_retrievals.findFirst.mockResolvedValue({
      id: 'old',
      requester_id: A,
      request_digest: 'd',
    });
    await svc.grant(actor, 'e-1', dto);
    expect(
      (commitDisclosureAndGrant as jest.Mock).mock.calls[0][1]
        .supersededGrantId,
    ).toBe('old');
  });

  it('re-serves a reusable grant without a second disclosure', async () => {
    const { svc, prisma } = build();
    (grantReuseDecision as jest.Mock).mockReturnValue('REUSE');
    prisma.export_retrievals.findFirst.mockResolvedValue({
      id: 'old',
      requester_id: A,
      request_digest: 'd',
      expires_at: expires,
      artifact_digest: 'art-old',
    });
    const out: any = await svc.grant(actor, 'e-1', dto);
    expect(out.delivered).toMatchObject({
      retrievalId: 'old',
      artifactDigest: 'art-old',
      expiresAt: expires,
    });
    expect(commitDisclosureAndGrant).not.toHaveBeenCalled();
  });

  it('refuses a key reused with a different request, and a key owned by another requester', async () => {
    const { svc, prisma } = build();
    (grantReuseDecision as jest.Mock).mockReturnValue('KEY_REUSED');
    prisma.export_retrievals.findFirst.mockResolvedValue({
      id: 'old',
      requester_id: A,
      request_digest: 'd',
    });
    await expect(svc.grant(actor, 'e-1', dto)).rejects.toBeInstanceOf(
      ConflictException,
    );
    (grantReuseDecision as jest.Mock).mockReturnValue('NEW');
    prisma.export_retrievals.findFirst.mockResolvedValue({
      id: 'old',
      requester_id: 'someone',
      request_digest: 'd',
    });
    await expect(svc.grant(actor, 'e-1', dto)).rejects.toBeInstanceOf(
      ConflictException,
    );
    expect(commitDisclosureAndGrant).not.toHaveBeenCalled();
  });

  it('starts no download when the disclosure receipt cannot be retained', async () => {
    (commitDisclosureAndGrant as jest.Mock).mockRejectedValue(new Error('db'));
    const { svc } = build();
    await expect(svc.grant(actor, 'e-1', dto)).rejects.toMatchObject({
      code: ErrorCode.EXPORT_DISCLOSURE_RECEIPT_UNAVAILABLE,
    });
  });
});

describe('CohortExportRetrievalService.readChunk', () => {
  const grantRow = { id: 'r-1', purpose: 'ADMINISTRATIVE_REPORT' };

  it('is not found when the export row is invisible', async () => {
    (loadRetrievalContext as jest.Mock).mockResolvedValue(ctx({ row: null }));
    const { svc, store } = build();
    await expect(svc.readChunk(actor, 'e-1', 'r-1', 0)).rejects.toMatchObject({
      code: ErrorCode.EXPORT_NOT_FOUND,
    });
    expect(store.readChunk).not.toHaveBeenCalled();
  });

  it('re-authorizes before each chunk and refuses when the proxy check fails', async () => {
    const { svc, prisma, store } = build();
    prisma.export_retrievals.findFirst.mockResolvedValue(grantRow);
    (proxyMayServeNextChunk as jest.Mock).mockReturnValue(false);
    await expect(svc.readChunk(actor, 'e-1', 'r-1', 0)).rejects.toMatchObject({
      code: ErrorCode.EXPORT_NOT_FOUND,
    });
    expect(prisma.export_retrievals.findFirst.mock.calls[0][0].where).toEqual({
      id: 'r-1',
      tenant_id: T,
      organization_id: ORG,
      export_id: 'e-1',
    });
    expect((decideRetrieval as jest.Mock).mock.calls[0][2].purpose).toBe(
      'ADMINISTRATIVE_REPORT',
    );
    expect(store.readChunk).not.toHaveBeenCalled();
  });

  it('checks with a null grant and an empty purpose when no grant exists', async () => {
    const { svc } = build();
    (proxyMayServeNextChunk as jest.Mock).mockReturnValue(false);
    await expect(svc.readChunk(actor, 'e-1', 'nope', 0)).rejects.toBeDefined();
    expect((proxyMayServeNextChunk as jest.Mock).mock.calls[0][0]).toBeNull();
    expect((decideRetrieval as jest.Mock).mock.calls[0][2].purpose).toBe('');
  });

  it('is not found when the artifact is gone or the chunk is past the end', async () => {
    const { svc, prisma } = build();
    prisma.export_retrievals.findFirst.mockResolvedValue(grantRow);
    (loadRetrievalContext as jest.Mock).mockResolvedValueOnce(
      ctx({ artifact: null }),
    );
    await expect(svc.readChunk(actor, 'e-1', 'r-1', 0)).rejects.toMatchObject({
      code: ErrorCode.EXPORT_NOT_FOUND,
    });
    await expect(svc.readChunk(actor, 'e-1', 'r-1', 2)).rejects.toMatchObject({
      code: ErrorCode.EXPORT_NOT_FOUND,
    });
  });

  it('streams chunks from the tenant store and marks the last one', async () => {
    const { svc, prisma, store } = build();
    prisma.export_retrievals.findFirst.mockResolvedValue(grantRow);
    store.readChunk
      .mockResolvedValueOnce(Buffer.alloc(PROXY_CHUNK_BYTES))
      .mockResolvedValueOnce(Buffer.alloc(10));
    const first = await svc.readChunk(actor, 'e-1', 'r-1', 0);
    expect(first.last).toBe(false);
    expect(store.readChunk).toHaveBeenLastCalledWith(
      T,
      'ref',
      0,
      PROXY_CHUNK_BYTES,
    );
    const second = await svc.readChunk(actor, 'e-1', 'r-1', 1);
    expect(second.last).toBe(true);
    expect(store.readChunk).toHaveBeenLastCalledWith(
      T,
      'ref',
      PROXY_CHUNK_BYTES,
      PROXY_CHUNK_BYTES,
    );
  });
});
