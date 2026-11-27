import {
  ForbiddenException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { sandboxEvidenceSignature } from './payroll-evidence';
import {
  APPROVER,
  createPayrollFixture,
  createRunDto,
  PAYROLL_ENV,
  PayrollFixture,
  PREPARER,
  INITIATE_BODY,
} from './payroll-test-fixture';

const KEY = 'sandbox-test-key';
const BATCH = 'batch-2026-11-a';

function statement(
  environment: 'SANDBOX' | 'LIVE',
  evidenceRef = 'bank-ack-1',
) {
  return {
    batchId: BATCH,
    evidenceRef,
    environment,
    signature: sandboxEvidenceSignature(KEY, {
      batchId: BATCH,
      evidenceRef,
      environment,
    }),
  };
}

describe('payroll provider acceptance is distinct from settlement (FR-030)', () => {
  let f: PayrollFixture;
  let runId: string;

  beforeEach(async () => {
    f = await createPayrollFixture();
    const run = await f.controller.createRun(f.req(PREPARER), createRunDto());
    runId = run.runId;
    await f.controller.calculate(f.req(PREPARER), runId);
    await f.controller.approve(f.req(APPROVER), runId);
    await f.controller.createInstructions(
      f.req(APPROVER),
      runId,
      INITIATE_BODY,
    );
  });

  afterEach(() => f.restoreEnv());

  it('FR-030: accepted instructions stay separate from settled value and unsigned or wrong-environment acceptance is refused', async () => {
    const req = f.req(APPROVER);
    await expect(
      f.controller.acceptBatch(req, runId, {
        ...statement('SANDBOX'),
        signature: 'deadbeef',
      }),
    ).rejects.toThrow(UnprocessableEntityException);
    await expect(
      f.controller.acceptBatch(req, runId, statement('LIVE')),
    ).rejects.toThrow(UnprocessableEntityException);
    expect((await f.controller.paymentSummary(req, runId)).currencies).toEqual([
      {
        currency: 'ZAR',
        instructed: '2690.00',
        accepted: '0.00',
        settled: '0.00',
      },
    ]);

    const accepted = await f.controller.acceptBatch(
      req,
      runId,
      statement('SANDBOX'),
    );

    expect(accepted.currencies).toEqual([
      {
        currency: 'ZAR',
        instructed: '2690.00',
        accepted: '2690.00',
        settled: '0.00',
      },
    ]);
    expect(accepted.instructions.every((i) => i.state === 'ACCEPTED')).toBe(
      true,
    );
  });

  it('FR-030: replaying the same signed batch acceptance records nothing new', async () => {
    const req = f.req(APPROVER);
    const first = await f.controller.acceptBatch(
      req,
      runId,
      statement('SANDBOX'),
    );
    const replay = await f.controller.acceptBatch(
      req,
      runId,
      statement('SANDBOX'),
    );
    expect(replay).toEqual(first);
    expect(replay.currencies[0].settled).toBe('0.00');
  });

  it('FR-030: acceptance is refused when the profile does not admit a sandbox provider environment', async () => {
    f.restoreEnv();
    const other = await createPayrollFixture({
      ...PAYROLL_ENV,
      PAYROLL_PROVIDER_ENVIRONMENT: 'SANDBOX',
    });
    const run = await other.controller.createRun(
      other.req(PREPARER),
      createRunDto(),
    );
    await other.controller.calculate(other.req(PREPARER), run.runId);
    await other.controller.approve(other.req(APPROVER), run.runId);
    await other.controller.createInstructions(
      other.req(APPROVER),
      run.runId,
      INITIATE_BODY,
    );
    // Initiation needs the sandbox (FR-015); acceptance then sees a profile that no longer admits it.
    delete process.env.PAYROLL_PROVIDER_ENVIRONMENT;
    await expect(
      other.controller.acceptBatch(
        other.req(APPROVER),
        run.runId,
        statement('SANDBOX'),
      ),
    ).rejects.toThrow(ForbiddenException);
    other.restoreEnv();
  });
});
