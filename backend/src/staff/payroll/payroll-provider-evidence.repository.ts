import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { formatMinorUnits } from './payroll-money';
import {
  PAYROLL_EVIDENCE_ID_REUSED,
  PayrollProviderEvidenceRow,
} from './payroll-provider-evidence';

/** The tenant, school and run that own an evidence row (FR-018, ADR-006). */
export interface PayrollEvidenceScope {
  tenantId: string;
  schoolId: string;
  runId: string;
}

/**
 * Durable, append-only store for payroll_provider_evidence (FR-008, FR-017,
 * FR-018). Every query carries the tenant, school and run predicates because
 * the backend connects as service_role, which bypasses RLS.
 */
@Injectable()
export class PayrollProviderEvidenceRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** Append a row. A reused evidence id is reported and never overwritten. */
  async insert(
    scope: PayrollEvidenceScope,
    row: PayrollProviderEvidenceRow,
  ): Promise<'INSERTED' | typeof PAYROLL_EVIDENCE_ID_REUSED> {
    try {
      await this.prisma.payroll_provider_evidence.create({
        data: {
          tenant_id: scope.tenantId,
          school_id: scope.schoolId,
          run_id: scope.runId,
          evidence_id: row.id,
          instruction_id: row.instructionId,
          employee_id: row.employeeId,
          kind: row.kind,
          amount: row.amount,
          currency: row.currency,
          environment: row.evidence.environment,
          evidence_ref: row.evidence.evidenceRef,
          statement_batch_id: `${row.kind}|${row.id}|${row.instructionId}|${row.amount}|${row.currency}`,
          authenticated: row.evidence.authenticated,
        },
      });
      return 'INSERTED';
    } catch (e) {
      if (
        e instanceof Prisma.PrismaClientKnownRequestError &&
        e.code === 'P2002'
      ) {
        return PAYROLL_EVIDENCE_ID_REUSED;
      }
      throw e;
    }
  }

  /** Read one row by its evidence id inside the given tenant, school and run. */
  async find(
    scope: PayrollEvidenceScope,
    evidenceId: string,
  ): Promise<PayrollProviderEvidenceRow | null> {
    const found = await this.prisma.payroll_provider_evidence.findFirst({
      where: {
        tenant_id: scope.tenantId,
        school_id: scope.schoolId,
        run_id: scope.runId,
        evidence_id: evidenceId,
      },
    });
    if (!found) return null;
    return Object.freeze({
      id: found.evidence_id,
      instructionId: found.instruction_id,
      employeeId: found.employee_id,
      kind: found.kind as 'SETTLEMENT' | 'RETURN',
      // Stored at minor-unit precision (ingest refuses finer amounts), so this never rounds.
      amount: formatMinorUnits(found.amount, found.currency),
      currency: found.currency,
      evidence: {
        authenticated: found.authenticated,
        environment: found.environment as 'SANDBOX' | 'LIVE',
        evidenceRef: found.evidence_ref,
      },
    });
  }
}
