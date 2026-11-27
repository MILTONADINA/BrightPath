import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  auditChainScope,
  type AuditVerification,
} from '../common/graph-security-audit-policy-helper';

export type AuditVerificationMode = 'SCHEDULED' | 'ON_DEMAND' | 'EXPORT';

/**
 * FR-008 detection record and alert. Every verification run is recorded
 * append-only; a break pages at threshold one (OPS-ALERTING-THRESHOLDS,
 * invariant breach, never tuned away). The alert line carries the chain
 * scope, the first-break sequence and class, and never a payload. A later
 * export cannot hide it: the run row is append-only and exports re-verify.
 */
@Injectable()
export class AuditIntegrityAlertService {
  private readonly logger = new Logger('AuditIntegrity');

  constructor(private readonly prisma: PrismaService) {}

  /**
   * `tenantId` null records a run of the platform chain (chain_scope
   * 'platform', tenant_id NULL), matching the table's scope check.
   */
  async recordRun(
    tenantId: string | null,
    mode: AuditVerificationMode,
    range: { from: number; through: number },
    result: AuditVerification,
  ) {
    const isBroken = result.status === 'BROKEN';
    const now = new Date();
    if (isBroken) {
      this.logger.error(
        JSON.stringify({
          event: 'audit.integrity.break',
          alert: 'PAGE',
          metric: 'audit_integrity_break_total',
          chain_scope: auditChainScope(tenantId),
          break_class: result.break_class,
          break_sequence: result.sequence,
          mode,
        }),
      );
    } else {
      this.logger.log(
        JSON.stringify({
          event: 'audit.verify.run',
          metric: 'audit_verify_total',
          result: 'VERIFIED',
          chain_scope: auditChainScope(tenantId),
          mode,
        }),
      );
    }
    return this.prisma.audit_verification_runs.create({
      data: {
        chain_scope: auditChainScope(tenantId),
        tenant_id: tenantId ?? null,
        mode,
        from_sequence: BigInt(range.from),
        through_sequence: BigInt(range.through),
        result: result.status,
        break_class: isBroken ? result.break_class : null,
        break_sequence:
          isBroken && result.sequence !== null ? BigInt(result.sequence) : null,
        alerted_at: isBroken ? now : null,
      },
      select: { id: true },
    });
  }

  recordBreak(
    tenantId: string,
    mode: AuditVerificationMode,
    result: AuditVerification,
    range: { first_sequence: number | null; last_sequence: number | null },
  ) {
    return this.recordRun(
      tenantId,
      mode,
      { from: range.first_sequence ?? 0, through: range.last_sequence ?? 0 },
      result,
    );
  }
}
