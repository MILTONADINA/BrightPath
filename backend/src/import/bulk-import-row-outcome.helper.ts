import { HttpException } from '@nestjs/common';
import { BackendProvisioningPending } from '../common/provisioning-saga.helper';
import { DurableEffectReconciliationRequired } from '../common/durable-effect-reconciliation.error';
import type { BulkImportJobStore } from './bulk-import-job.store';
import type { BulkImportRowExecutor } from './bulk-import-row.executor';
import type {
  BulkImportJobRecord,
  PreparedBulkImportRow,
} from './bulk-import.types';

function safeMessage(error: unknown): string {
  if (error instanceof HttpException) {
    const response = error.getResponse();
    if (typeof response === 'string') return response;
    if (response && typeof response === 'object') {
      const message = (response as { message?: unknown }).message;
      if (typeof message === 'string') return message;
      if (Array.isArray(message))
        return message.filter((v) => typeof v === 'string').join('; ');
    }
  }
  return error instanceof Error ? error.message : 'Import row failed';
}

/** INV-CONC-036: an effect outcome and its checkpoint are separate boundaries. */
export async function executeAndCheckpointImportRow(
  store: BulkImportJobStore,
  executor: BulkImportRowExecutor,
  job: BulkImportJobRecord,
  row: PreparedBulkImportRow,
): Promise<boolean> {
  let rowError: { row: number; message: string } | undefined;
  try {
    await executor.execute(job, row);
  } catch (error) {
    if (
      error instanceof BackendProvisioningPending ||
      error instanceof DurableEffectReconciliationRequired
    ) {
      await store.defer(
        job,
        error instanceof BackendProvisioningPending
          ? `Provisioning reconciliation ${error.reconciliationId}`
          : error.message,
        true,
      );
      return false;
    }
    if (
      !(error instanceof HttpException) ||
      error.getStatus() >= 500 ||
      error.getStatus() === 429
    ) {
      // A provider/server error does not prove that an attempted effect failed
      // before commit. In particular, cancellation cannot erase that evidence.
      await store.defer(job, safeMessage(error), true);
      return false;
    }
    if ([401, 403, 404].includes(error.getStatus())) {
      await store.fail(job, safeMessage(error));
      return false;
    }
    rowError = {
      row: row.sourceRow,
      message: safeMessage(error).slice(0, 300),
    };
  }
  try {
    await store.recordOutcome(job, rowError);
  } catch (error) {
    // Never reclassify a checkpoint failure as a failed business effect or
    // attempt a second error checkpoint. Its commit may already have happened.
    await store.defer(job, safeMessage(error), true);
    return false;
  }
  return true;
}
