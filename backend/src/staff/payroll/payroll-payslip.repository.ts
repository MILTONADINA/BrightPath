import { randomUUID } from 'crypto';
import type { payroll_payslips } from '@prisma/client';
import type { PrismaService } from '../../prisma/prisma.service';
import { canonicalJson, payrollDigest } from './payroll-digest';
import type { PayrollPayslip } from './payroll-documents';
import {
  mapPayrollUniqueViolation,
  payrollStoreIntegrity,
} from './payroll-errors';
import type { PayrollPayeeVault } from './payroll-payee-vault';
import type { PayrollReadScope, StoredPayrollRun } from './payroll-run-context';

/** Metadata of an issued payslip: no amount leaves through this shape. */
export interface PayrollPayslipRecord {
  payslipId: string;
  runId: string;
  runVersion: number;
  employeeId: string;
  userId: string | null;
  currency: string;
  calculationDigest: string;
  contentDigest: string;
  issuedAt: string;
  seq: bigint;
}

/** The payslip columns a record reads; the clock and sequence may be absent in a fake. */
type PayslipRow = Pick<
  payroll_payslips,
  | 'id'
  | 'run_id'
  | 'run_version'
  | 'employee_id'
  | 'user_id'
  | 'currency'
  | 'calculation_digest'
  | 'content_digest'
> &
  Partial<Pick<payroll_payslips, 'issued_at' | 'seq'>>;

function recordOf(row: PayslipRow): PayrollPayslipRecord {
  return {
    payslipId: row.id,
    runId: row.run_id,
    runVersion: row.run_version,
    employeeId: row.employee_id,
    userId: row.user_id ?? null,
    currency: row.currency,
    calculationDigest: row.calculation_digest,
    contentDigest: row.content_digest,
    issuedAt: new Date(row.issued_at ?? Date.now()).toISOString(),
    seq: BigInt(row.seq ?? 0),
  };
}

/**
 * Durable, content-addressed payslip documents (FR-009, FR-023, FR-027). The
 * document is sealed at rest; reads verify its content address before any
 * disclosure. Every query names tenant_id and the leaf organization_id.
 */
export class PayrollPayslipRecords {
  constructor(
    private readonly prisma: PrismaService,
    private readonly vault: PayrollPayeeVault,
  ) {}

  /** Issue once per employee and calculation; a repeat returns the stored record. */
  async issue(
    run: StoredPayrollRun,
    slips: readonly (PayrollPayslip & { userId: string | null })[],
    intentId: string,
    actorId: string,
  ): Promise<Array<PayrollPayslipRecord & { replay: boolean }>> {
    const scope = {
      tenant_id: run.tenantId,
      organization_id: run.organizationId,
    };
    try {
      return await this.prisma.$transaction(async (tx) => {
        const out: Array<PayrollPayslipRecord & { replay: boolean }> = [];
        let issued = 0;
        for (const slip of slips) {
          const existing = await tx.payroll_payslips.findFirst({
            where: {
              ...scope,
              run_id: run.id,
              employee_id: slip.employeeId,
              calculation_digest: slip.calculationDigest,
            },
          });
          if (existing) {
            out.push({ ...recordOf(existing), replay: true });
            continue;
          }
          const { userId, ...document } = slip;
          const created = await tx.payroll_payslips.create({
            data: {
              ...scope,
              id: randomUUID(),
              run_id: run.id,
              run_version: slip.runVersion,
              employee_id: slip.employeeId,
              user_id: userId,
              intent_id: intentId,
              currency: slip.currency,
              calculation_digest: slip.calculationDigest,
              content_digest: slip.contentDigest,
              // FR-027: payslip figures are sealed at rest.
              sealed_document: this.vault.seal(canonicalJson(document)),
              file_ref: null,
              issued_by: actorId,
            },
          });
          issued += 1;
          out.push({ ...recordOf(created), replay: false });
        }
        if (issued > 0) {
          await tx.audit_logs.create({
            data: {
              tenant_id: run.tenantId,
              school_id: run.organizationId,
              user_id: null,
              action: 'payroll.payslip.issued',
              resource_type: 'payroll_run',
              resource_id: run.id,
              status: 'SUCCESS',
              changes: { actorPrincipalId: actorId, issued, intentId },
            },
          });
        }
        return out;
      });
    } catch (error) {
      throw mapPayrollUniqueViolation(error);
    }
  }

  /** One payslip inside explicit leaf schools, opened and re-verified. */
  async find(
    scope: PayrollReadScope,
    payslipId: string,
  ): Promise<{
    record: PayrollPayslipRecord;
    document: PayrollPayslip;
  } | null> {
    const row = await this.prisma.payroll_payslips.findFirst({
      where: {
        tenant_id: scope.tenantId,
        organization_id: { in: [...scope.organizationIds] },
        id: payslipId,
      },
    });
    if (!row) return null;
    const document = JSON.parse(
      this.vault.open(row.sealed_document),
    ) as PayrollPayslip;
    const { contentDigest, ...body } = document;
    if (
      contentDigest !== row.content_digest ||
      payrollDigest(body) !== row.content_digest
    ) {
      throw payrollStoreIntegrity();
    }
    return { record: recordOf(row), document };
  }

  /** The caller's own payslips (relationship: user_id), newest first, keyset paged. */
  async listOwn(
    scope: PayrollReadScope,
    userId: string,
    page: { before: bigint | null; limit: number },
  ): Promise<PayrollPayslipRecord[]> {
    const rows = await this.prisma.payroll_payslips.findMany({
      where: {
        tenant_id: scope.tenantId,
        organization_id: { in: [...scope.organizationIds] },
        user_id: userId,
        ...(page.before !== null ? { seq: { lt: page.before } } : {}),
      },
      orderBy: { seq: 'desc' },
      take: page.limit,
    });
    return rows.map(recordOf);
  }
}
