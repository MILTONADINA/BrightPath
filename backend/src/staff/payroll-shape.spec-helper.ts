import { sandboxEvidenceSignature } from './payroll/payroll-evidence';
import {
  PayrollInitiationAdapter,
  type PayrollInitiationOutcome,
} from './payroll/payroll-initiation.adapter';
import {
  APPROVER,
  createPayrollFixture,
  createRunDto,
  PAYROLL_ENV,
  type PayrollFixture,
  PREPARER,
} from './payroll/payroll-test-fixture';

export const KEY = 'sandbox-test-key';
export const RECONCILER = 'recon-shape';

/** Every provider call loses its response, so instructions stay indeterminate. */
class LostResponseProvider extends PayrollInitiationAdapter {
  initiate(): PayrollInitiationOutcome {
    throw new Error('provider timeout');
  }
}

/** Signed sandbox evidence for a batch id (`sandboxEvidenceSignature`). */
export function signed(batchId: string, evidenceRef: string) {
  return {
    evidenceRef,
    environment: 'SANDBOX' as const,
    signature: sandboxEvidenceSignature(KEY, {
      batchId,
      evidenceRef,
      environment: 'SANDBOX',
    }),
  };
}

/**
 * The payroll response-shape world (INV-CONTRACT-023): the real controllers
 * over the durable sandbox store, with a run frozen, calculated and approved
 * (a reconciler holds payroll.reconcile). `pay()` initiates and accepts the
 * instructions so returns and reconciliations have something to act on.
 */
export async function payrollShapeWorld(
  env: Record<string, string> = PAYROLL_ENV,
): Promise<PayrollFixture & { runId: string; pay: () => Promise<void> }> {
  const f = await createPayrollFixture(env, new LostResponseProvider());
  const base = createRunDto();
  const run = await f.controller.createRun(f.req(PREPARER), {
    ...base,
    grants: [
      ...base.grants,
      { principalId: RECONCILER, capabilities: ['payroll.reconcile'] },
    ],
  });
  await f.controller.calculate(f.req(PREPARER), run.runId);
  await f.controller.approve(f.req(APPROVER), run.runId);
  const pay = async () => {
    await f.controller.createInstructions(f.req(APPROVER), run.runId, {
      intentId: 'intent-shape-initiate',
    });
    await f.controller.acceptBatch(f.req(APPROVER), run.runId, {
      batchId: 'batch-shape-01',
      ...signed('batch-shape-01', 'bank-ack-shape'),
    });
  };
  return Object.assign(f, { runId: run.runId, pay });
}
