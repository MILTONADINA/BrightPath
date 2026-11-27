import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { DomainException, ErrorCode } from '../../common/errors';
import type { ActorRoleRow } from '../../common/organization-scope.helper';
import {
  DURABLE_PROCESS_AUDIT_CAPABILITIES as CAP,
  holdsDurableProcessAuditCapability,
} from '../../common/capabilities/durable-process-audit.capabilities';
import { verifyTenantChain } from './audit-chain-verifier.helper';
import { appendAuditFact } from './audit-fact-writer.helper';
import {
  AUDIT_INTEGRITY_MAX_RANGE,
  type AuditChainCheckpoint,
  type AuditIntegrityResult,
} from './audit-fact.types';
import type { DurableProcessAuditIntegrityQueryDto } from './dto/durable-process-audit-query.dto';

export const AUDIT_INTEGRITY_OPERATION = 'audit.integrity.verify';

export interface AuditIntegrityCaller {
  principalId: string;
  operator: boolean;
  roleRows: readonly ActorRoleRow[];
}

/**
 * GET /platform/audit/integrity (FR-002, BP-AUDIT-EXPORT-AC-001): verify one
 * tenant chain over a bounded range, optionally against an externally retained
 * checkpoint. Operator-only and capability-gated (deny by default).
 */
@Injectable()
export class AuditIntegrityService {
  private readonly logger = new Logger(AuditIntegrityService.name);

  constructor(private readonly prisma: PrismaService) {}

  async verify(
    caller: AuditIntegrityCaller,
    query: DurableProcessAuditIntegrityQueryDto,
  ): Promise<AuditIntegrityResult> {
    if (
      !caller.operator ||
      !holdsDurableProcessAuditCapability(CAP.INTEGRITY_VERIFY, caller.roleRows)
    ) {
      this.logger.warn('Audit integrity verification denied');
      throw new DomainException(
        ErrorCode.AUDIT_CAPABILITY_DENIED,
        'Audit integrity verification is not granted',
      );
    }
    const from = BigInt(query.from_sequence);
    const to = BigInt(query.to_sequence);
    if (
      to < from ||
      to - from + BigInt(1) > BigInt(AUDIT_INTEGRITY_MAX_RANGE)
    ) {
      throw new DomainException(
        ErrorCode.AUDIT_INTEGRITY_RANGE_INVALID,
        `The range must be ascending and cover at most ${AUDIT_INTEGRITY_MAX_RANGE} facts`,
      );
    }
    const checkpoint = this.checkpoint(query);
    const result = await verifyTenantChain(
      this.prisma,
      query.tenant_id,
      from,
      to,
      checkpoint,
    );
    if (!result.verified) {
      // Page-worthy signal (spec Observability): kind and sequence only.
      this.logger.error(
        JSON.stringify({
          metric: 'audit_integrity_failures_total',
          kind: result.first_divergence?.kind,
          sequence: result.first_divergence?.sequence,
        }),
      );
    }
    // The verification read is itself an audited access (separate authority).
    await this.prisma.$transaction((tx) =>
      appendAuditFact(tx, {
        tenantId: query.tenant_id,
        organizationId: null,
        factClass: 'ACCESS_AUDIT',
        catalogueOperationId: AUDIT_INTEGRITY_OPERATION,
        principalType: 'OPERATOR',
        principalId: caller.principalId,
        decision: 'ALLOWED',
        reasonCategory: result.verified ? 'chain_verified' : 'chain_diverged',
        targetRef: `audit_chain:${query.tenant_id}`,
      }),
    );
    return result;
  }

  private checkpoint(
    query: DurableProcessAuditIntegrityQueryDto,
  ): AuditChainCheckpoint | undefined {
    const hasSeq = query.checkpoint_sequence !== undefined;
    const hasHash = query.checkpoint_hash !== undefined;
    if (hasSeq !== hasHash) {
      throw new DomainException(
        ErrorCode.AUDIT_INTEGRITY_RANGE_INVALID,
        'checkpoint_sequence and checkpoint_hash must be sent together',
      );
    }
    if (!hasSeq) return undefined;
    return {
      sequence: BigInt(query.checkpoint_sequence as string),
      hash: query.checkpoint_hash as string,
    };
  }
}
