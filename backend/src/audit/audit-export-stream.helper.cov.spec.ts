import {
  AUDIT_STREAM_PAGE,
  auditExportNdjson,
  verifyAuditCohort,
} from './audit-export-stream.helper';
import { readAuditChainPage } from './audit-chain.helper';
import {
  redactAuditFactForExport,
  verifyAuditChain,
} from '../common/graph-security-audit-policy-helper';

jest.mock('./audit-chain.helper', () => ({ readAuditChainPage: jest.fn() }));
jest.mock('../common/graph-security-audit-policy-helper', () => ({
  auditChainScope: (t: string) => `scope:${t}`,
  redactAuditFactForExport: jest.fn((r: { sequence: number }) => ({
    redacted: true,
    sequence: r.sequence,
  })),
  verifyAuditChain: jest.fn(),
}));

const readPage = readAuditChainPage as jest.Mock;
const verify = verifyAuditChain as jest.Mock;
const prisma = {} as never;
const WIN_START = new Date('2026-01-01T00:00:00Z');
const WIN_END = new Date('2026-12-31T00:00:00Z');
const scope = (over: Record<string, unknown> = {}) => ({
  tenantId: 't1',
  schoolScoped: false,
  schoolId: null,
  windowStart: WIN_START,
  windowEnd: WIN_END,
  ...over,
});
const manifest = (over: Record<string, unknown> = {}) =>
  ({
    first_sequence: 1,
    last_sequence: 2,
    first_prev_hash: 'p0',
    head_hash: 'h2',
    fact_count: 2,
    completeness: 'COMPLETE',
    ...over,
  }) as never;
const row = (sequence: number, over: Record<string, unknown> = {}) => ({
  sequence,
  created_at: new Date('2026-06-01T00:00:00Z'),
  school_id: 'sch-1',
  prev_hash: `p${sequence - 1}`,
  event_hash: `h${sequence}`,
  ...over,
});
const drain = async (gen: AsyncGenerator<string>) => {
  const out: string[] = [];
  for await (const l of gen) out.push(l);
  return out;
};

/** The requester stays authorized at every page boundary. */
const authorized = () => Promise.resolve(true);

beforeEach(() => {
  readPage.mockReset();
  verify.mockReset();
  (redactAuditFactForExport as jest.Mock).mockClear();
});

describe('auditExportNdjson', () => {
  it('emits manifest, redacted facts and a trailer, scoping every page read to the tenant', async () => {
    readPage.mockResolvedValueOnce([row(1), row(2)]);
    const lines = (
      await drain(auditExportNdjson(prisma, manifest(), scope(), authorized))
    ).map((l) => JSON.parse(l));
    expect(lines.map((l) => l.type)).toEqual([
      'manifest',
      'fact',
      'fact',
      'end',
    ]);
    expect(lines[1].entry).toEqual({ redacted: true, sequence: 1 });
    expect(lines[3]).toEqual({
      type: 'end',
      fact_count: 2,
      completeness: 'COMPLETE',
    });
    expect(readPage).toHaveBeenCalledWith(
      prisma,
      't1',
      1,
      2,
      AUDIT_STREAM_PAGE,
    );
  });

  it('withholds out-of-window rows and, for school exports, rows of other schools', async () => {
    readPage.mockResolvedValueOnce([
      row(1, { created_at: new Date('2025-01-01T00:00:00Z') }),
      row(2, { school_id: 'other' }),
    ]);
    const lines = (
      await drain(
        auditExportNdjson(
          prisma,
          manifest(),
          scope({ schoolScoped: true, schoolId: 'sch-1' }),
          authorized,
        ),
      )
    ).map((l) => JSON.parse(l));
    expect(lines[1].entry).toEqual({
      withheld: true,
      sequence: 1,
      prev_hash: 'p0',
      event_hash: 'h1',
    });
    expect(lines[2].entry).toEqual({
      withheld: true,
      sequence: 2,
      prev_hash: 'p1',
      event_hash: 'h2',
    });
    expect(redactAuditFactForExport).not.toHaveBeenCalled();
  });

  it('withholds everything of a school export that has no school id', async () => {
    readPage.mockResolvedValueOnce([row(1, { school_id: null })]);
    const lines = (
      await drain(
        auditExportNdjson(
          prisma,
          manifest({ last_sequence: 1 }),
          scope({ schoolScoped: true, schoolId: null }),
          authorized,
        ),
      )
    ).map((l) => JSON.parse(l));
    expect(lines[1].entry.withheld).toBe(true);
  });

  it('streams only manifest and trailer for an empty cohort and stops on an empty page', async () => {
    const empty = await drain(
      auditExportNdjson(
        prisma,
        manifest({ first_sequence: null, last_sequence: null, fact_count: 0 }),
        scope(),
        authorized,
      ),
    );
    expect(empty).toHaveLength(2);
    expect(readPage).not.toHaveBeenCalled();
    readPage.mockResolvedValueOnce([]);
    expect(
      await drain(auditExportNdjson(prisma, manifest(), scope(), authorized)),
    ).toHaveLength(2);
  });

  it('pages forward from the last returned sequence', async () => {
    readPage.mockResolvedValueOnce([row(1)]).mockResolvedValueOnce([row(2)]);
    const lines = await drain(
      auditExportNdjson(prisma, manifest(), scope(), authorized),
    );
    expect(lines).toHaveLength(4);
    expect(readPage.mock.calls[1][2]).toBe(2);
  });
});

describe('verifyAuditCohort', () => {
  const sig = () => true;

  it('returns VERIFIED with the streamed total and carries the checkpoint on the final flush', async () => {
    readPage.mockResolvedValueOnce([row(1), row(2)]);
    verify.mockReturnValue({
      status: 'VERIFIED',
      fact_count: 2,
      head_hash: 'h2',
    });
    const cp = { sequence: 2 } as never;
    const res = await verifyAuditCohort(prisma, manifest(), scope(), cp, sig);
    expect(res).toEqual({ status: 'VERIFIED', fact_count: 2, head_hash: 'h2' });
    const opts = verify.mock.calls[0][1];
    expect(opts).toMatchObject({
      chainScope: 'scope:t1',
      mode: 'ARTIFACT',
      expectedFirstSequence: 1,
      expectedFirstPrevHash: 'p0',
      expectedLastSequence: 2,
      expectedHeadHash: 'h2',
      checkpoint: cp,
    });
    expect(opts.expectedCount).toBeUndefined();
    expect(opts.verifySignature).toBe(sig);
  });

  it('passes the expected count when the page total differs and no checkpoint for an empty cohort', async () => {
    readPage.mockResolvedValueOnce([row(1)]);
    verify.mockReturnValue({ status: 'BROKEN', reason: 'COUNT' });
    const res = await verifyAuditCohort(
      prisma,
      manifest({ fact_count: 5, last_sequence: 1 }),
      scope(),
      null,
      sig,
      'LIVE',
    );
    expect(res).toEqual({ status: 'BROKEN', reason: 'COUNT' });
    expect(verify.mock.calls[0][1]).toMatchObject({
      expectedCount: 5,
      mode: 'LIVE',
    });

    verify
      .mockReset()
      .mockReturnValue({ status: 'VERIFIED', fact_count: 0, head_hash: null });
    const none = await verifyAuditCohort(
      prisma,
      manifest({
        first_sequence: null,
        last_sequence: null,
        first_prev_hash: null,
        head_hash: null,
        fact_count: 0,
      }),
      scope(),
      { sequence: 1 } as never,
      sig,
    );
    expect(none.status).toBe('VERIFIED');
    expect(verify.mock.calls[0][1]).toMatchObject({
      expectedFirstSequence: 1,
      expectedFirstPrevHash: undefined,
      expectedLastSequence: undefined,
      expectedHeadHash: undefined,
      checkpoint: null,
    });
  });

  it('verifies in bounded pages, carries the running link, and aborts on the first break', async () => {
    const big = Array.from({ length: AUDIT_STREAM_PAGE + 1 }, (_, i) =>
      row(i + 1),
    );
    readPage.mockResolvedValueOnce(big);
    verify
      .mockReturnValueOnce({
        status: 'VERIFIED',
        fact_count: AUDIT_STREAM_PAGE - 1,
        head_hash: 'mid',
      })
      .mockReturnValueOnce({
        status: 'VERIFIED',
        fact_count: 2,
        head_hash: 'end',
      });
    const res = await verifyAuditCohort(
      prisma,
      manifest({
        last_sequence: AUDIT_STREAM_PAGE + 1,
        fact_count: AUDIT_STREAM_PAGE + 1,
      }),
      scope(),
      null,
      sig,
    );
    expect(res).toEqual({
      status: 'VERIFIED',
      fact_count: AUDIT_STREAM_PAGE + 1,
      head_hash: 'end',
    });
    expect(verify).toHaveBeenCalledTimes(2);
    expect(verify.mock.calls[1][1]).toMatchObject({
      expectedFirstSequence: AUDIT_STREAM_PAGE,
      expectedFirstPrevHash: 'mid',
    });

    verify
      .mockReset()
      .mockReturnValueOnce({ status: 'BROKEN', reason: 'LINK' });
    readPage.mockResolvedValueOnce(big);
    const broken = await verifyAuditCohort(
      prisma,
      manifest({
        last_sequence: AUDIT_STREAM_PAGE + 1,
        fact_count: AUDIT_STREAM_PAGE + 1,
      }),
      scope(),
      null,
      sig,
    );
    expect(broken).toEqual({ status: 'BROKEN', reason: 'LINK' });
    expect(verify).toHaveBeenCalledTimes(1);
  });
});
