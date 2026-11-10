import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  ProviderBindingChange,
  ProviderCustodyVerdict,
  ProviderOperationRequest,
  advertisedOperations,
  decideProviderOperation,
  decisionsInvalidatedBy,
  deriveOperationStatus,
  ProviderOperationStatus,
  RELEASE_AUTHORITY_ENFORCED,
} from '../common/graph-provider-custody-policy-helper';
import {
  DECISION_PUBLIC_SELECT,
  decisionScope,
  toDecisionView,
  toPolicyDecision,
} from './provider-decisions.helper';

/** Hard ceiling for one decision read (NFR: <= 20 integration rows/tenant). */
const DECISION_READ_LIMIT = 100;

/**
 * Provider-operation decisions (FR-013..FR-021, US-73.5, US-73.6).
 *
 * Reads are tenant-or-catalogue scoped (tenant from the JWT). Decision rows
 * are written only by the reviewed control-plane process (not by this API);
 * this service reads, evaluates and invalidates. Invalidation never edits a
 * decision's binding: it moves status to INVALIDATED and revalidation inserts
 * a superseding row.
 */
@Injectable()
export class ProviderDecisionsService {
  private readonly logger = new Logger(ProviderDecisionsService.name);

  constructor(private readonly prisma: PrismaService) {}

  /** Keyset-paged, secret-free list of decisions visible to the tenant. */
  async list(tenantId: string, limit = 25, cursor?: string) {
    const take = Math.min(Math.max(limit, 1), DECISION_READ_LIMIT);
    const rows = await this.prisma.integration_provider_decisions.findMany({
      where: {
        AND: [decisionScope(tenantId), cursor ? { id: { gt: cursor } } : {}],
      },
      select: DECISION_PUBLIC_SELECT,
      orderBy: { id: 'asc' },
      take: take + 1,
    });
    const page = rows.slice(0, take);
    return {
      data: page.map(toDecisionView),
      next_cursor: rows.length > take ? page[page.length - 1].id : null,
    };
  }

  private async load(tenantId: string, provider: string, operation?: string) {
    const rows = await this.prisma.integration_provider_decisions.findMany({
      where: {
        AND: [
          decisionScope(tenantId),
          { provider },
          operation ? { catalogue_operation_id: operation } : {},
        ],
      },
      select: DECISION_PUBLIC_SELECT,
      orderBy: { valid_from: 'desc' },
      take: DECISION_READ_LIMIT,
    });
    return rows.map(toPolicyDecision);
  }

  /** FR-014..FR-018: the verdict for one exact operation. */
  async evaluate(
    tenantId: string,
    req: ProviderOperationRequest,
    now = new Date(),
  ): Promise<ProviderCustodyVerdict> {
    const decisions = await this.load(
      tenantId,
      req.provider,
      req.catalogue_operation_id,
    );
    const verdict = decideProviderOperation(req, decisions, now);
    if (verdict.kind === 'deny') {
      // Reason class only; no protected identifiers (INV-SEC-005).
      this.logger.warn(
        `provider_operation_denied reason=${verdict.reason} op=${req.catalogue_operation_id}`,
      );
    }
    return verdict;
  }

  /** Throwing form for services: 403 not admitted, 409 when evidence is stale. */
  async assertAdmitted(
    tenantId: string,
    req: ProviderOperationRequest,
    now = new Date(),
  ): Promise<string> {
    const verdict = await this.evaluate(tenantId, req, now);
    if (verdict.kind === 'allow') return verdict.decision_id;
    const stale = verdict.reason.startsWith('evidence_') ||
      verdict.reason === 'decision_expired' ||
      verdict.reason === 'decision_invalidated';
    throw new DomainException(
      stale
        ? ErrorCode.PROVIDER_EVIDENCE_STALE
        : ErrorCode.PROVIDER_OPERATION_NOT_ADMITTED,
      stale
        ? 'The provider evidence for this operation is not current'
        : 'This provider operation is not admitted',
      { reason: verdict.reason },
    );
  }

  /** FR-019 / SC-006: operations a provider may advertise (none today). */
  async advertised(tenantId: string, provider: string, now = new Date()) {
    return advertisedOperations(await this.load(tenantId, provider), now);
  }

  /** FR-021: the projected status of a provider's best decision. */
  async status(
    tenantId: string,
    provider: string,
    now = new Date(),
  ): Promise<ProviderOperationStatus> {
    const decisions = await this.load(tenantId, provider);
    if (decisions.length === 0) return 'CANDIDATE';
    const rank: ProviderOperationStatus[] = [
      'ENABLED',
      'LIVE_PENDING_RELEASE',
      'SANDBOX',
      'NEEDS_REVALIDATION',
      'DISABLED',
      'CANDIDATE',
    ];
    const statuses = decisions.map((decision) =>
      deriveOperationStatus({
        decision,
        release_authority_enforced: RELEASE_AUTHORITY_ENFORCED,
        profile_admits_operation: RELEASE_AUTHORITY_ENFORCED,
        now,
      }),
    );
    return rank.find((s) => statuses.includes(s)) ?? 'CANDIDATE';
  }

  /**
   * FR-020: invalidate the tenant's decisions whose binding differs from a
   * changed account, currency, signing key or API version. Catalogue rows
   * (tenant_id NULL) are control-plane and are never touched from here.
   */
  async invalidateOnChange(
    tenantId: string,
    change: ProviderBindingChange,
    reason: string,
    now = new Date(),
  ): Promise<number> {
    const rows = await this.prisma.integration_provider_decisions.findMany({
      where: { tenant_id: tenantId, provider: change.provider },
      select: DECISION_PUBLIC_SELECT,
      take: DECISION_READ_LIMIT,
    });
    const ids = decisionsInvalidatedBy(change, rows.map(toPolicyDecision));
    if (ids.length === 0) return 0;
    const result = await this.prisma.integration_provider_decisions.updateMany({
      where: {
        tenant_id: tenantId,
        id: { in: ids },
        status: { notIn: ['INVALIDATED', 'SUPERSEDED'] },
      },
      data: { status: 'INVALIDATED', invalidated_at: now, invalidated_reason: reason },
    });
    this.logger.warn(
      `integration.decision.invalidated count=${result.count} reason=${reason}`,
    );
    return result.count;
  }

  /** Disconnect / compromise: every tenant decision for the provider (Recovery). */
  async invalidateAllForProvider(
    tenantId: string,
    provider: string,
    reason: string,
    now = new Date(),
  ): Promise<number> {
    const result = await this.prisma.integration_provider_decisions.updateMany({
      where: {
        tenant_id: tenantId,
        provider,
        status: { notIn: ['INVALIDATED', 'SUPERSEDED'] },
      },
      data: { status: 'INVALIDATED', invalidated_at: now, invalidated_reason: reason },
    });
    return result.count;
  }
}
