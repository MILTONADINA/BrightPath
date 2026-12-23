import { Inject, Injectable } from '@nestjs/common';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import type { PrismaService } from '../prisma/prisma.service';
import {
  payrollExportAllowed,
  reconcileBankAcknowledgement,
  type PayeeOutcome,
} from './cohort-export-issuance.helper';
import { exportAuditRow } from './cohort-export-mapping.helper';
import {
  CohortTooLargeError,
  type CohortExportDomainPurpose,
  type CohortExportSource,
} from './cohort-export-ports';
import type {
  CohortSnapshotMember,
  SourceRowVersion,
} from './cohort-export-snapshot.helper';

/**
 * BPB-API-COHORT-EXPORT FR-010 (BP-BLUEPRINT-0238): payroll bank file and payslip
 * cohorts, producible ONLY from an APPROVED payroll snapshot.
 *
 * No payroll tables exist in this schema yet; the payroll calculation and approval
 * content belongs to the payroll feature (spec Assumptions). This source therefore reads
 * through the PayrollSnapshotReader port, whose default binding has no snapshot, so both
 * purposes refuse at SNAPSHOT_BOUND. Nothing here writes payroll or payment state:
 * export success never marks anything paid.
 *
 * Money: amounts are carried as the payroll feature's Decimal serialised to a string,
 * with their currency, one line per payee; nothing is summed, converted or rounded.
 */

export const COHORT_EXPORT_PAYROLL_SNAPSHOTS = Symbol(
  'COHORT_EXPORT_PAYROLL_SNAPSHOTS',
);
export const PAYROLL_MEMBER_READ_CEILING = 20_000;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface PayrollSnapshotHeader {
  id: string;
  tenant_id: string;
  organization_id: string;
  /** 'APPROVED' is the only exportable status; a changed source invalidates approval. */
  status: string;
  /** Monotonic approval version; part of every member's source version. */
  version: string;
}

export interface PayrollPayeeLine {
  payee_id: string;
  tenant_id: string;
  organization_id: string;
  line_version: string;
  /** The only identity in the file; no account is stored (D29-NOPAYEE-004). */
  staff_id: string;
  /** Decimal as string, exactly as persisted (never a JS number). */
  net_amount: string;
  currency: string;
}

/** Read-only port onto the payroll feature's approved snapshot (no write method). */
export interface PayrollSnapshotReader {
  findSnapshot(
    tenantId: string,
    organizationId: string,
    snapshotId: string,
  ): Promise<PayrollSnapshotHeader | null>;
  /** Bounded: at most `limit` lines, ordered by payee_id. */
  readLines(
    tenantId: string,
    organizationId: string,
    snapshotId: string,
    payeeIds: readonly string[] | null,
    limit: number,
  ): Promise<PayrollPayeeLine[]>;
}

/** Default: no payroll snapshot store is wired, so every payroll export refuses. */
export class UnavailablePayrollSnapshotReader implements PayrollSnapshotReader {
  findSnapshot(): Promise<PayrollSnapshotHeader | null> {
    return Promise.resolve(null);
  }
  readLines(): Promise<PayrollPayeeLine[]> {
    return Promise.resolve([]);
  }
}

/** Allow-list: exactly one snapshot id (payslip may also name one payee). */
export function payrollFilters(
  filters: Record<string, string>,
  allowPayee: boolean,
): { snapshotId: string; payeeId: string | null } {
  let snapshotId: string | null = null;
  let payeeId: string | null = null;
  for (const [key, value] of Object.entries(filters)) {
    if (key === 'payroll_snapshot_id' && UUID.test(value)) snapshotId = value;
    else if (allowPayee && key === 'payee_id' && UUID.test(value))
      payeeId = value;
    else throw new Error(`filter ${key} is not allowed`);
  }
  if (!snapshotId) throw new Error('payroll_snapshot_id is required');
  return { snapshotId, payeeId };
}

abstract class PayrollCohortSource implements CohortExportSource {
  abstract readonly purpose: CohortExportDomainPurpose;
  abstract readonly template_id: string;
  protected abstract readonly allowPayeeFilter: boolean;
  readonly columns = ['staff_id', 'currency', 'net_amount'] as const;
  readonly format = 'csv' as const;
  readonly template_version = '1';

  constructor(protected readonly payroll: PayrollSnapshotReader) {}

  /** Resolve under the one leaf; a non-APPROVED snapshot is refused (FR-010). */
  private async approved(
    tenantId: string,
    organizationId: string,
    snapshotId: string,
  ): Promise<PayrollSnapshotHeader> {
    const snap = await this.payroll.findSnapshot(
      tenantId,
      organizationId,
      snapshotId,
    );
    if (
      !snap ||
      snap.tenant_id !== tenantId ||
      snap.organization_id !== organizationId ||
      !payrollExportAllowed(snap.status)
    ) {
      throw new Error('payroll snapshot is not approved');
    }
    return snap;
  }

  async resolveMembers(
    tenantId: string,
    scope: ActorOrganizationScope,
    filters: Record<string, string>,
  ): Promise<CohortSnapshotMember[]> {
    // The generator always passes exactly one leaf (the job's organization_id).
    if (scope.tenantWide || scope.organizationIds.length !== 1)
      throw new Error('payroll export needs exactly one school');
    const organizationId = scope.organizationIds[0];
    const f = payrollFilters(filters, this.allowPayeeFilter);
    const snap = await this.approved(tenantId, organizationId, f.snapshotId);
    const lines = await this.payroll.readLines(
      tenantId,
      organizationId,
      f.snapshotId,
      f.payeeId ? [f.payeeId] : null,
      PAYROLL_MEMBER_READ_CEILING + 1,
    );
    if (lines.length > PAYROLL_MEMBER_READ_CEILING)
      throw new CohortTooLargeError();
    return lines.map((l) => ({
      source_id: l.payee_id,
      organization_id: l.organization_id,
      source_version: `${snap.version}:${l.line_version}`,
    }));
  }

  async readRows(
    tenantId: string,
    organizationIds: readonly string[],
    sourceIds: readonly string[],
    filters: Record<string, string>,
  ): Promise<{
    versions: SourceRowVersion[];
    rows: Record<string, unknown>[];
  }> {
    if (organizationIds.length !== 1) throw new Error('one school required');
    const organizationId = organizationIds[0];
    const f = payrollFilters(filters, this.allowPayeeFilter);
    // Approval is re-checked at render: a revoked approval refuses the whole render.
    const snap = await this.approved(tenantId, organizationId, f.snapshotId);
    const lines = await this.payroll.readLines(
      tenantId,
      organizationId,
      f.snapshotId,
      sourceIds,
      sourceIds.length,
    );
    return {
      versions: lines.map((l) => ({
        source_id: l.payee_id,
        tenant_id: l.tenant_id,
        organization_id: l.organization_id,
        source_version: `${snap.version}:${l.line_version}`,
      })),
      rows: lines.map((l) => ({
        staff_id: l.staff_id,
        currency: l.currency,
        net_amount: l.net_amount,
      })),
    };
  }
}

/** Bank/provider file: not an official document and never a payment. */
@Injectable()
export class CohortExportPayrollBankFileSource extends PayrollCohortSource {
  readonly purpose = 'PAYROLL_BANK_FILE' as const;
  readonly template_id = 'payroll-bank-file';
  protected readonly allowPayeeFilter = false;

  constructor(
    @Inject(COHORT_EXPORT_PAYROLL_SNAPSHOTS) payroll: PayrollSnapshotReader,
  ) {
    super(payroll);
  }
}

/** Payslip: an official document (FR-009), issued only after VERIFIED and a key. */
@Injectable()
export class CohortExportPayslipSource extends PayrollCohortSource {
  readonly purpose = 'PAYSLIP' as const;
  readonly template_id = 'payslip';
  protected readonly allowPayeeFilter = true;

  constructor(
    @Inject(COHORT_EXPORT_PAYROLL_SNAPSHOTS) payroll: PayrollSnapshotReader,
  ) {
    super(payroll);
  }

  /** A payslip's result is "published" only while its snapshot is still APPROVED. */
  async resultsPublished(
    tenantId: string,
    organizationIds: readonly string[],
    _sourceIds: readonly string[],
    filters: Record<string, string>,
  ): Promise<boolean> {
    if (organizationIds.length !== 1) return false;
    const f = payrollFilters(filters, true);
    const snap = await this.payroll.findSnapshot(
      tenantId,
      organizationIds[0],
      f.snapshotId,
    );
    return !!snap && payrollExportAllowed(snap.status);
  }
}

export interface BankAcknowledgementEvidence {
  export_id: string;
  outcomes: Array<{
    payee_id: string;
    outcome: PayeeOutcome;
    marked_paid: false;
  }>;
  indeterminate: number;
}

/**
 * FR-010: record a (possibly partial) bank acknowledgement against one payroll bank
 * export as append-only evidence in an in-transaction audit row. Every payee the bank
 * did not acknowledge stays INDETERMINATE; nothing is marked paid and no payment row is
 * written. Refuses an export outside the caller's tenant/leaf or not a finished bank file.
 *
 * OPEN QUESTION (O-52-GEN-2): the spec's Data Model names no per-payee outcome table and
 * no bank-acknowledgement intake route (provider settlement belongs to the payroll
 * feature). Until one is decided the evidence lives only in this audit row and no route
 * calls this function.
 */
export async function recordBankAcknowledgement(
  prisma: PrismaService,
  scope: { tenantId: string; organizationId: string; actorId: string },
  exportId: string,
  acknowledged: ReadonlyMap<string, 'ACKNOWLEDGED' | 'REJECTED'>,
): Promise<BankAcknowledgementEvidence> {
  const where = {
    tenant_id: scope.tenantId,
    organization_id: scope.organizationId,
  };
  const job = await prisma.export_jobs.findFirst({
    where: {
      ...where,
      id: exportId,
      purpose: 'PAYROLL_BANK_FILE',
      state: {
        in: ['READY', 'PARTIAL', 'EXPIRED', 'REVOKED_FOR_FUTURE_ACCESS'],
      },
    },
    select: { id: true },
  });
  if (!job) throw new Error('bank export not found');
  const members = await prisma.export_snapshot_members.findMany({
    where: { ...where, export_id: exportId },
    select: { source_id: true },
    orderBy: { ordinal: 'asc' },
    take: PAYROLL_MEMBER_READ_CEILING,
  });
  const payees = members.map((m) => m.source_id);
  const inExport = new Set(payees);
  for (const id of acknowledged.keys()) {
    if (!inExport.has(id))
      throw new Error('acknowledged payee is not in the export');
  }
  const outcomes = reconcileBankAcknowledgement(payees, acknowledged);
  const evidence: BankAcknowledgementEvidence = {
    export_id: exportId,
    outcomes,
    indeterminate: outcomes.filter((o) => o.outcome === 'INDETERMINATE').length,
  };
  await prisma.$transaction(async (tx) => {
    await tx.audit_logs.create({
      data: exportAuditRow(
        scope.tenantId,
        scope.organizationId,
        scope.actorId,
        exportId,
        'export.bank_acknowledgement',
        { ...evidence, outcomes: evidence.outcomes.map((o) => ({ ...o })) },
      ),
    });
  });
  return evidence;
}
