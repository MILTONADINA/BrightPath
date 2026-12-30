import { HttpException } from '@nestjs/common';
import {
  PAYROLL_SANDBOX_EVIDENCE_KEY,
  sandboxEvidenceSignature,
} from './payroll-evidence';
import {
  APPROVER,
  createPayrollFixture,
  createRunDto,
  INITIATE_BODY,
  PAYROLL_ENV,
  PayrollFixture,
  PREPARER,
} from './payroll-test-fixture';

const BATCH = 'batch-2026-11-b';
const EVIDENCE_REF = 'bank-ack-29';
const SIGNING_VALUE = PAYROLL_ENV[PAYROLL_SANDBOX_EVIDENCE_KEY];

async function refusalOf(
  fn: () => unknown,
): Promise<{ status: number; code?: string }> {
  try {
    await fn();
  } catch (err) {
    if (err instanceof HttpException) {
      const body = err.getResponse() as { code?: string };
      return { status: err.getStatus(), code: body.code };
    }
    throw err;
  }
  throw new Error('expected a refusal');
}

function statement(
  environment: 'SANDBOX' | 'LIVE' = 'SANDBOX',
  signedWith = SIGNING_VALUE,
) {
  return {
    batchId: BATCH,
    evidenceRef: EVIDENCE_REF,
    environment,
    signature: sandboxEvidenceSignature(signedWith, {
      batchId: BATCH,
      evidenceRef: EVIDENCE_REF,
      environment,
    }),
  };
}

describe('FR-029: acceptance is recorded only from authenticated provider evidence', () => {
  let f: PayrollFixture;
  let runId: string;

  beforeEach(async () => {
    f = await createPayrollFixture();
    runId = (await f.controller.createRun(f.req(PREPARER), createRunDto()))
      .runId;
    await f.controller.calculate(f.req(PREPARER), runId);
    await f.controller.approve(f.req(APPROVER), runId);
    await f.controller.createInstructions(
      f.req(APPROVER),
      runId,
      INITIATE_BODY,
    );
  });

  afterEach(() => f.restoreEnv());

  const accepted = async () =>
    (await f.controller.paymentSummary(f.req(APPROVER), runId)).currencies.map(
      (c) => c.accepted,
    );

  it('FR-029: an unsigned callback, a signature from another key, and an empty signature each leave acceptance unrecorded', async () => {
    for (const signature of [
      '',
      'deadbeef',
      statement('SANDBOX', 'a-different-signing-value').signature,
    ]) {
      expect(
        await refusalOf(() =>
          f.controller.acceptBatch(f.req(APPROVER), runId, {
            ...statement(),
            signature,
          }),
        ),
      ).toMatchObject({ status: 422 });
    }

    expect(await accepted()).toEqual(['0.00']);
  });

  it('FR-029: the wrong environment cannot mark acceptance even with a valid signature', async () => {
    expect(
      await refusalOf(() =>
        f.controller.acceptBatch(f.req(APPROVER), runId, statement('LIVE')),
      ),
    ).toMatchObject({ status: 422 });

    expect(await accepted()).toEqual(['0.00']);
  });

  it('FR-029: with no evidence-signing configuration, nothing authenticates and nothing is accepted', async () => {
    f.restoreEnv();
    f = await createPayrollFixture({
      ...PAYROLL_ENV,
      [PAYROLL_SANDBOX_EVIDENCE_KEY]: undefined,
    });
    const run = await f.controller.createRun(f.req(PREPARER), createRunDto());
    await f.controller.calculate(f.req(PREPARER), run.runId);
    await f.controller.approve(f.req(APPROVER), run.runId);
    await f.controller.createInstructions(
      f.req(APPROVER),
      run.runId,
      INITIATE_BODY,
    );

    expect(
      await refusalOf(() =>
        f.controller.acceptBatch(f.req(APPROVER), run.runId, statement()),
      ),
    ).toMatchObject({ status: 422 });
    expect(
      (
        await f.controller.paymentSummary(f.req(APPROVER), run.runId)
      ).currencies.map((c) => c.accepted),
    ).toEqual(['0.00']);
  });

  it('FR-029: authenticated sandbox evidence records acceptance of the exact batch, and it is never settlement', async () => {
    const summary = await f.controller.acceptBatch(
      f.req(APPROVER),
      runId,
      statement(),
    );

    expect(summary.currencies).toEqual([
      {
        currency: 'ZAR',
        instructed: '2690.00',
        accepted: '2690.00',
        settled: '0.00',
      },
    ]);
    expect(summary.instructions.every((i) => i.state === 'ACCEPTED')).toBe(
      true,
    );
  });
});
