import 'reflect-metadata';
import { DomainException } from '../errors/domain.exception';
import { ErrorCode } from '../errors/error-codes';
import { SESSION_CUSTODY_CAPABILITIES as CAPS } from '../capabilities/session-custody.capabilities';
import { PARAMETER_COMPARISON_CLAIM } from './session-custody-readiness.service';
import {
  CUSTODY_VERDICT_CLAIM,
  SessionCustodyEvidenceRecorderService,
} from './session-custody-evidence-recorder.service';
import { assertCustodyOperator } from './session-custody-operator.helper';
import { receiptDigest } from './evidence-receipt-filter.helper';
import { setSessionCustodyMetricSink } from './session-custody-metrics.helper';

jest.mock('./session-custody-operator.helper', () => ({
  assertCustodyOperator: jest.fn(),
}));

const OPERATOR = '3f2c9b6e-8a1d-4d5e-9b7a-1c2d3e4f5a6b';
const RUN = '4f2c9b6e-8a1d-4d5e-9b7a-1c2d3e4f5a6c';
const assertOp = assertCustodyOperator as jest.Mock;

function build() {
  const prisma = {};
  const receipts = { record: jest.fn().mockResolvedValue({ id: 'receipt-1' }) };
  const readiness = { getCustodyBlock: jest.fn() };
  const svc = new SessionCustodyEvidenceRecorderService(
    prisma as never,
    receipts as never,
    readiness as never,
  );
  return { svc, prisma, receipts, readiness };
}
async function failure(p: Promise<unknown>): Promise<DomainException> {
  try {
    await p;
  } catch (e) {
    expect(e).toBeInstanceOf(DomainException);
    return e as DomainException;
  }
  throw new Error('expected a refusal');
}
const code = (e: DomainException) => (e.getResponse() as { code: string }).code;

describe('SessionCustodyEvidenceRecorderService.recordCustodyVerdicts', () => {
  beforeEach(() => assertOp.mockReset().mockResolvedValue(undefined));

  it('records a rejected verdict with a digest-bound receipt and one audit event', async () => {
    const { svc, receipts, prisma } = build();
    const sink = jest.fn();
    setSessionCustodyMetricSink(sink);
    try {
      const out = await svc.recordCustodyVerdicts({
        operatorId: OPERATOR,
        runId: RUN,
        verdicts: [
          {
            kind: 'rejected',
            source: 'cli',
            evidenceIds: ['EV-1', 'bad id', 'EV-1', 'AB-2'],
            missing: ['threat-model', 7 as never],
          },
          { kind: 'proposal' },
        ],
      });
      expect(out.status).toBe('REJECTED');
      expect(out.receiptId).toBe('receipt-1');
      expect(out.receipt).toEqual({
        kind: CUSTODY_VERDICT_CLAIM,
        run_id: RUN,
        verdicts: [
          { kind: 'rejected', source: 'cli', missing: ['threat-model', '7'] },
          { kind: 'proposal', source: '', missing: [] },
        ],
      });
      expect(out.digest).toBe(receiptDigest(out.receipt));
      expect(
        sink.mock.calls.map((c) => JSON.parse(c[0]).labels.verdict),
      ).toEqual(['rejected', 'proposal']);
      expect(receipts.record).toHaveBeenCalledWith(
        {
          runId: RUN,
          claim: CUSTODY_VERDICT_CLAIM,
          status: 'REJECTED',
          evidenceIds: ['AB-2', 'EV-1'],
          evidenceDigest: out.digest,
        },
        {
          eventType: 'CUSTODY_VERDICT_COMPUTED',
          actorId: OPERATOR,
          facts: {
            verdict: 'REJECTED',
            claims: 2,
            evidence_ids: ['AB-2', 'EV-1'],
          },
        },
      );
      // live authority recheck at BOTH step boundaries, before and right before the write
      expect(assertOp.mock.calls.map((c) => [c[0], c[1], c[2], c[3]])).toEqual([
        [prisma, OPERATOR, CAPS.CUSTODY_VERDICT_RECORD, 'verdict.start'],
        [prisma, OPERATOR, CAPS.CUSTODY_VERDICT_RECORD, 'verdict.record'],
      ]);
    } finally {
      setSessionCustodyMetricSink(null);
    }
  });
  it('status precedence: rejected over proposal over no_claim; a fresh run id is minted when absent', async () => {
    const { svc } = build();
    const status = async (kinds: string[]) =>
      (
        await svc.recordCustodyVerdicts({
          operatorId: OPERATOR,
          verdicts: kinds.map((kind) => ({ kind })),
        })
      ).status;
    expect(await status(['no_claim', 'proposal'])).toBe('PROPOSAL');
    expect(await status(['no_claim'])).toBe('NO_CLAIM');
    expect(await status([])).toBe('NO_CLAIM');
    expect(await status(['proposal', 'rejected'])).toBe('REJECTED');
    const a = await svc.recordCustodyVerdicts({
      operatorId: OPERATOR,
      verdicts: [],
    });
    const b = await svc.recordCustodyVerdicts({
      operatorId: OPERATOR,
      verdicts: [],
    });
    expect(a.receipt.run_id).not.toBe(b.receipt.run_id);
    expect(a.receipt.run_id).toMatch(/^[0-9a-f-]{36}$/);
  });
  it('refuses an accepted verdict (acceptance cannot be proven from a report) and records nothing', async () => {
    const { svc, receipts } = build();
    const e = await failure(
      svc.recordCustodyVerdicts({
        operatorId: OPERATOR,
        verdicts: [{ kind: 'proposal' }, { kind: 'accepted' }],
      }),
    );
    expect(code(e)).toBe(ErrorCode.CUSTODY_ACCEPTANCE_UNPROVEN);
    expect(receipts.record).not.toHaveBeenCalled();
  });
  it.each([
    ['unknown kind', [{ kind: 'maybe' }]],
    ['missing kind', [{}]],
    ['null entry', [null]],
    [
      'over the bound',
      Array.from({ length: 101 }, () => ({ kind: 'no_claim' })),
    ],
    ['not a list', 'verdicts'],
  ])('refuses %s as invalid input', async (_n, verdicts) => {
    const { svc, receipts } = build();
    const e = await failure(
      svc.recordCustodyVerdicts({
        operatorId: OPERATOR,
        verdicts: verdicts as never,
      }),
    );
    expect(code(e)).toBe(ErrorCode.CUSTODY_INPUT_INVALID);
    expect(receipts.record).not.toHaveBeenCalled();
  });
  it('refuses a secret-shaped field before any write', async () => {
    const { svc, receipts } = build();
    await expect(
      svc.recordCustodyVerdicts({
        operatorId: OPERATOR,
        verdicts: [
          {
            kind: 'rejected',
            source: 'Bearer eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.c2lnbmF0dXJl',
          },
        ],
      }),
    ).rejects.toThrow();
    expect(receipts.record).not.toHaveBeenCalled();
  });
  it('a revoked operator stops the run at the next boundary with no receipt', async () => {
    const { svc, receipts } = build();
    assertOp
      .mockResolvedValueOnce(undefined)
      .mockRejectedValueOnce(
        new DomainException(ErrorCode.CUSTODY_INPUT_INVALID, 'revoked'),
      );
    await expect(
      svc.recordCustodyVerdicts({
        operatorId: OPERATOR,
        verdicts: [{ kind: 'no_claim' }],
      }),
    ).rejects.toThrow('revoked');
    expect(receipts.record).not.toHaveBeenCalled();
    assertOp
      .mockReset()
      .mockRejectedValueOnce(
        new DomainException(ErrorCode.CUSTODY_INPUT_INVALID, 'not an operator'),
      );
    await expect(
      svc.recordCustodyVerdicts({ operatorId: OPERATOR, verdicts: [] }),
    ).rejects.toThrow('not an operator');
  });
  it('a failed receipt write is not reported as recorded', async () => {
    const { svc, receipts } = build();
    receipts.record.mockRejectedValue(new Error('db down'));
    await expect(
      svc.recordCustodyVerdicts({
        operatorId: OPERATOR,
        verdicts: [{ kind: 'no_claim' }],
      }),
    ).rejects.toThrow('db down');
  });
});

describe('SessionCustodyEvidenceRecorderService.recordParameterComparison', () => {
  const block = {
    evaluated: true,
    profileVersion: 'p1',
    unboundConstants: 2,
    outOfSet: 1,
    unconfigured: 0,
    unsupportedFeatures: 0,
    activationAllowed: false,
  };
  beforeEach(() => assertOp.mockReset().mockResolvedValue(undefined));

  it('records the comparison with the environment it was given', async () => {
    const { svc, receipts, readiness, prisma } = build();
    readiness.getCustodyBlock.mockResolvedValue(block);
    const env = { X: '1' };
    const out = await svc.recordParameterComparison({
      operatorId: OPERATOR,
      runId: RUN,
      env,
    });
    expect(readiness.getCustodyBlock).toHaveBeenCalledWith(env);
    expect(out).toMatchObject({ block, receiptId: 'receipt-1' });
    expect(out.digest).toBe(
      receiptDigest({ kind: PARAMETER_COMPARISON_CLAIM, run_id: RUN, block }),
    );
    expect(receipts.record).toHaveBeenCalledWith(
      {
        runId: RUN,
        claim: PARAMETER_COMPARISON_CLAIM,
        status: 'RECORDED',
        evidenceIds: [],
        evidenceDigest: out.digest,
      },
      {
        eventType: 'PARAMETER_COMPARISON',
        actorId: OPERATOR,
        facts: {
          profile_version: 'p1',
          unbound_constants: 2,
          out_of_set: 1,
          unconfigured: 0,
          unsupported_features: 0,
          activation_allowed: false,
        },
      },
    );
    expect(assertOp.mock.calls.map((c) => [c[0], c[2], c[3]])).toEqual([
      [prisma, CAPS.PARAMETER_COMPARISON_RECORD, 'comparison.start'],
      [prisma, CAPS.PARAMETER_COMPARISON_RECORD, 'comparison.record'],
    ]);
  });
  it('defaults to process.env and mints a run id', async () => {
    const { svc, readiness } = build();
    readiness.getCustodyBlock.mockResolvedValue(block);
    const out = await svc.recordParameterComparison({ operatorId: OPERATOR });
    expect(readiness.getCustodyBlock).toHaveBeenCalledWith(process.env);
    expect(out.receiptId).toBe('receipt-1');
  });
  it('fails closed when the custody evidence was not evaluated: no receipt, no second authority check', async () => {
    const { svc, receipts, readiness } = build();
    readiness.getCustodyBlock.mockResolvedValue({ ...block, evaluated: false });
    const e = await failure(
      svc.recordParameterComparison({ operatorId: OPERATOR }),
    );
    expect(code(e)).toBe(ErrorCode.CUSTODY_EVIDENCE_UNAVAILABLE);
    expect(receipts.record).not.toHaveBeenCalled();
    expect(assertOp).toHaveBeenCalledTimes(1);
  });
  it('an operator revoked before the write records nothing', async () => {
    const { svc, receipts, readiness } = build();
    readiness.getCustodyBlock.mockResolvedValue(block);
    assertOp
      .mockResolvedValueOnce(undefined)
      .mockRejectedValueOnce(new Error('revoked'));
    await expect(
      svc.recordParameterComparison({ operatorId: OPERATOR }),
    ).rejects.toThrow('revoked');
    expect(receipts.record).not.toHaveBeenCalled();
  });
});
