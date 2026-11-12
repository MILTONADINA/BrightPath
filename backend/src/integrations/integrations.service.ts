import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type {
  ProviderCustodyVerdict,
  ProviderOperationRequest,
} from '../common/graph-provider-custody-policy-helper';
import { IntegrationsCredentialsService } from './integrations-credentials.service';
import { IntegrationsTestService } from './integrations-test.service';
import {
  IntegrationProviderProjection,
  evaluateCapability,
  loadDecisionsByProvider,
  projectProvider,
} from './integrations-capability-status.helper';

/**
 * Integrations facade: credential custody and connection tests (delegated),
 * plus the feature 73 provider projection and per-capability admission.
 *
 * FR-019: a provider without a current account contract is a CANDIDATE that
 * advertises no operation. FR-014: missing, expired, contradictory,
 * sandbox-only or revoked evidence refuses new effects ONLY for the dependent
 * capability; unrelated capabilities and the least-privileged reconciliation
 * path for an already started effect stay available. Tenant always comes from
 * the caller's JWT; decision reads are tenant-or-catalogue scoped.
 */
@Injectable()
export class IntegrationsService {
  private readonly logger = new Logger(IntegrationsService.name);

  constructor(
    private readonly credentialsService: IntegrationsCredentialsService,
    private readonly testService: IntegrationsTestService,
    private readonly prisma: PrismaService,
  ) {}

  saveCredentials(
    tenantId: string,
    type: string,
    provider: string,
    credentials: Record<string, unknown>,
  ) {
    return this.credentialsService.saveCredentials(
      tenantId,
      type,
      provider,
      credentials,
    );
  }

  getCredentials(tenantId: string, type: string, provider: string) {
    return this.credentialsService.getCredentials(tenantId, type, provider);
  }

  testConnection(
    tenantId: string,
    type: string,
    provider: string,
    credentials?: Record<string, unknown>,
  ) {
    return this.testService.testConnection(
      tenantId,
      type,
      provider,
      credentials,
    );
  }

  /** FR-019 / FR-021: candidate-versus-enabled projection of one provider. */
  async providerStatus(
    tenantId: string,
    provider: string,
    now = new Date(),
  ): Promise<IntegrationProviderProjection & { provider: string }> {
    const byProvider = await loadDecisionsByProvider(this.prisma, tenantId, [
      provider,
    ]);
    return {
      provider,
      ...projectProvider(byProvider.get(provider) ?? [], now),
    };
  }

  /** FR-014: the verdict for one exact capability, judged on its own. */
  async capabilityVerdict(
    tenantId: string,
    req: ProviderOperationRequest,
    now = new Date(),
  ): Promise<ProviderCustodyVerdict> {
    const byProvider = await loadDecisionsByProvider(this.prisma, tenantId, [
      req.provider,
    ]);
    const verdict = evaluateCapability(
      req,
      byProvider.get(req.provider) ?? [],
      now,
    );
    if (verdict.kind === 'deny') {
      // Reason class and operation id only; no protected identifiers.
      this.logger.warn(
        `provider_operation_denied reason=${verdict.reason} op=${req.catalogue_operation_id}`,
      );
    }
    return verdict;
  }

  /**
   * FR-014: refuse a NEW effect for the dependent capability. 409 when the
   * decision matches but its evidence or validity is stale, 403 otherwise.
   * Returns the admitting decision id.
   */
  async assertNewEffectAdmitted(
    tenantId: string,
    req: ProviderOperationRequest,
    now = new Date(),
  ): Promise<string> {
    return this.admit(
      tenantId,
      { ...req, reconciliation_of_started_effect: false },
      now,
    );
  }

  /**
   * FR-014 / US-73.6: least-privileged reconciliation or containment of an
   * effect that was already started. Stays admitted when only evidence went
   * stale; it never admits a new effect.
   */
  async assertReconciliationAdmitted(
    tenantId: string,
    req: ProviderOperationRequest,
    now = new Date(),
  ): Promise<string> {
    return this.admit(
      tenantId,
      { ...req, reconciliation_of_started_effect: true },
      now,
    );
  }

  private async admit(
    tenantId: string,
    req: ProviderOperationRequest,
    now: Date,
  ): Promise<string> {
    const verdict = await this.capabilityVerdict(tenantId, req, now);
    if (verdict.kind === 'allow') return verdict.decision_id;
    const stale =
      verdict.reason.startsWith('evidence_') ||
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
}
