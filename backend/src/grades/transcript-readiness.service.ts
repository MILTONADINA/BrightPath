import { Injectable, UnprocessableEntityException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  operationReadiness,
  type OperationReadiness,
  type TenantAuthorityConfig,
  type TranscriptOperation,
} from './transcript-authority-readiness.helper';

/**
 * FR-001 / US-90.1: reads each per-tenant authority from its versioned table and
 * answers whether an operation may run. Nothing is inferred: a missing authority
 * is reported by name, and an operation that needs it is refused (422, coded).
 *
 * fee_schedule has no transcript fee schedule table yet (fee_policy_versions is
 * the school fee policy, not a transcript fee schedule), so it is always reported
 * as not configured. This is recorded as an open question, not defaulted.
 */
@Injectable()
export class TranscriptReadinessService {
  constructor(private readonly prisma: PrismaService) {}

  async readiness(
    tenantId: string,
    operation: TranscriptOperation,
    issuerId?: string,
  ): Promise<OperationReadiness> {
    const config = await this.loadConfig(tenantId, issuerId);
    return operationReadiness(operation, config);
  }

  /** Refuses (422 TRANSCRIPT.AUTHORITY.NOT_CONFIGURED) before any read or write. */
  async assertReady(
    tenantId: string,
    operation: TranscriptOperation,
    issuerId?: string,
  ): Promise<void> {
    const answer = await this.readiness(tenantId, operation, issuerId);
    if (answer.status === 'not_configured') {
      throw new UnprocessableEntityException({
        code: 'TRANSCRIPT.AUTHORITY.NOT_CONFIGURED',
        message: `${operation} is not configured: ${answer.missing.join(', ')}`,
        operation,
        missing: answer.missing,
      });
    }
  }

  private async loadConfig(
    tenantId: string,
    issuerId?: string,
  ): Promise<TenantAuthorityConfig> {
    const issuerWhere = issuerId ? { issuer_id: issuerId } : {};
    const [scale, rule, schema, disclosure] = await Promise.all([
      this.prisma.grading_scale_versions.findFirst({
        where: { tenant_id: tenantId },
        orderBy: { version_no: 'desc' },
        select: { version_no: true },
      }),
      this.prisma.gpa_rule_versions.findFirst({
        where: { tenant_id: tenantId },
        orderBy: { version_no: 'desc' },
        select: { version_no: true },
      }),
      this.prisma.transcript_issuer_schemas.findFirst({
        where: { tenant_id: tenantId, ...issuerWhere },
        orderBy: { schema_version: 'desc' },
        select: { issuer_id: true, schema_version: true },
      }),
      this.prisma.transcript_disclosure_policies.findFirst({
        where: { tenant_id: tenantId, ...issuerWhere },
        orderBy: { schema_version: 'desc' },
        select: { issuer_id: true, schema_version: true },
      }),
    ]);
    return {
      grading_scale: scale,
      gpa_rule: rule,
      issuer_schema: schema,
      disclosure_policy: disclosure,
      fee_schedule: null,
    };
  }
}
