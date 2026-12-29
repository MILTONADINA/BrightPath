import { Injectable, NotFoundException } from '@nestjs/common';
import { randomUUID } from 'crypto';
import {
  PAYROLL_APPROVAL_STALE,
  PAYROLL_CAPABILITY_MISSING,
} from './payroll-approval';
import { PayrollBankFileAdapter } from './payroll-bank-file.adapter';
import {
  PAYROLL_EXPORT_RETRIEVE,
  retrieveBankExport,
} from './payroll-documents';
import {
  PayrollProfileService,
  PayrollRuntimeProfile,
} from './payroll-profile';
import { RELEASE_OPERATION_DISABLED } from './payroll-profile-gate';
import {
  instructedElsewhere,
  PAYROLL_PERIOD_ALREADY_INSTRUCTED,
} from './payroll-period';
import {
  findVisibleRun,
  hasCurrentApproval,
  PayrollActor,
  PayrollSandboxStore,
  refuse,
  requireEnabled,
  requireFreshStepUp,
  runRef,
  StoredBankExport,
} from './payroll-run-context';
import { PayrollRunAuthority } from './payroll-run-authority';

/** Payroll must be enabled and the export separately admitted (OWNER-EXPORT-001). */
function requireExportAdmitted(profile: PayrollRuntimeProfile): void {
  requireEnabled(profile);
  if (!profile.exportAdmissionRef) {
    throw refuse(403, RELEASE_OPERATION_DISABLED);
  }
}

/** The only purpose a bank file may be generated or retrieved for (FR-004). */
export const PAYROLL_BANK_FILE_PURPOSE = 'payroll.bank_file';

/** Generation returns metadata only; bytes are retrieved by a separate call. */
export interface PayrollBankFileMetadata {
  exportId: string;
  runId: string;
  runVersion: number;
  purpose: string;
  currency: string;
  employeeCount: number;
  contentDigest: string;
}

function metadataOf(record: StoredBankExport): PayrollBankFileMetadata {
  const { exportId, runId, runVersion, purpose, currency } = record;
  return {
    exportId,
    runId,
    runVersion,
    purpose,
    currency,
    employeeCount: record.employeeCount,
    contentDigest: record.contentDigest,
  };
}

/**
 * Sandbox bank-file generation and retrieval (FR-003, FR-004). Reached through
 * this service only; the profile-enabled export route will call it. Neither
 * operation marks wages paid or starts a provider (FR-015, FR-030).
 */
@Injectable()
export class PayrollExportService {
  constructor(
    private readonly store: PayrollSandboxStore,
    private readonly profiles: PayrollProfileService,
    private readonly adapter: PayrollBankFileAdapter,
    private readonly authority: PayrollRunAuthority,
  ) {}

  /**
   * Generation: needs the export capability and a current approval. The same
   * intent_id returns the export it already produced (no second file).
   */
  async generateBankFile(
    actor: PayrollActor,
    runId: string,
    intentId: string | null = null,
  ): Promise<PayrollBankFileMetadata> {
    requireExportAdmitted(this.profiles.current());
    requireFreshStepUp(actor);
    const run = await findVisibleRun(this.store, actor, runId);
    if (
      !(await this.authority.capabilitiesOf(actor, run)).includes(
        PAYROLL_EXPORT_RETRIEVE,
      )
    ) {
      throw refuse(403, PAYROLL_CAPABILITY_MISSING);
    }
    const ref = runRef(run);
    if (!ref || !run.calculation) {
      throw refuse(409, 'payroll.run_state_invalid');
    }
    const prior = intentId
      ? run.exports.find((e) => e.intentId === intentId)
      : undefined;
    if (prior) return metadataOf(prior);
    // D29-PERIOD-ONCE-003: the file would list whole net amounts again.
    if ((await instructedElsewhere(this.store, run)).size > 0) {
      throw refuse(409, PAYROLL_PERIOD_ALREADY_INSTRUCTED);
    }
    const outcome = this.adapter.render({
      run: { ...ref, currency: run.currency },
      approvals: run.approvals,
      netLines: run.calculation.lines,
      members: run.members.map((m) => m.employeeId),
    });
    if (!outcome.ok) throw refuse(409, outcome.code);
    const record: StoredBankExport = {
      exportId: randomUUID(),
      runId: run.id,
      runVersion: ref.version,
      purpose: PAYROLL_BANK_FILE_PURPOSE,
      currency: outcome.export.currency,
      employeeCount: outcome.export.employeeCount,
      contentDigest: outcome.export.contentDigest,
      bytes: outcome.export.bytes,
      intentId,
      createdBy: actor.principalId,
    };
    // FR-003: recording the export never changes payment state or run status.
    await this.store.put(
      { ...run, exports: [...run.exports, record] },
      actor.principalId,
    );
    return metadataOf(record);
  }

  /**
   * Retrieval re-authorizes the current caller (capability and scope), the
   * purpose and the object (the export must still bind a current approval).
   */
  async retrieveBankFile(
    actor: PayrollActor,
    runId: string,
    exportId: string,
    purpose: string,
  ) {
    requireExportAdmitted(this.profiles.current());
    requireFreshStepUp(actor);
    const run = await findVisibleRun(this.store, actor, runId);
    const record = run.exports.find((e) => e.exportId === exportId);
    if (!record) throw new NotFoundException({ code: 'NOT_FOUND' });
    const authorized = retrieveBankExport({
      stored: {
        runId: run.id,
        tenantId: run.tenantId,
        organizationId: run.organizationId,
        bytes: record.bytes,
        contentDigest: record.contentDigest,
      },
      caller: {
        capabilities: await this.authority.capabilitiesOf(actor, run),
        tenantId: actor.tenantId,
        organizationId: run.organizationId,
      },
    });
    if (!authorized.ok) {
      if (authorized.code === 'NOT_FOUND') {
        throw new NotFoundException({ code: 'NOT_FOUND' });
      }
      throw refuse(409, authorized.code);
    }
    if (record.purpose !== purpose) {
      throw refuse(403, 'payroll.purpose_mismatch');
    }
    if (!hasCurrentApproval(run)) throw refuse(409, PAYROLL_APPROVAL_STALE);
    // Receipt before disclosure; retrieval never marks wages paid (FR-003).
    await this.store.repository.recordRead(run, actor.principalId, {
      action: 'payroll.export.retrieved',
      details: { exportId: record.exportId, purpose },
    });
    return { ...metadataOf(record), bytes: authorized.bytes };
  }
}
