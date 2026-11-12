import { Injectable, NotFoundException } from '@nestjs/common';
import type { ProviderBindingChange } from '../common/graph-provider-custody-policy-helper';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { ProviderDecisionsService } from './provider-decisions.service';
import {
  ProviderCustodyBindingChangeDto,
  bindingChangeOf,
  enableDenial,
  loadDecisionsByProvider,
  projectProvider,
} from './integrations-capability-status.helper';

export interface IntegrationUpdateInput {
  is_active?: boolean;
  purpose?: string;
  binding_change?: ProviderCustodyBindingChangeDto;
}

type PublicRow = { id: string; provider: string; integration_type?: string };

/**
 * Read/update operations on a tenant's integration_settings rows.
 *
 * Every read carries the feature 73 projection (FR-019/FR-021): a provider
 * with no current account contract is CANDIDATE and advertises nothing. The
 * tenant always comes from the JWT. integration_settings is a tenant-level
 * table (no school column), so the tenant predicate is its full scope.
 */
@Injectable()
export class IntegrationsManagementService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly decisions: ProviderDecisionsService,
  ) {}

  /** Public-safe projection: never the config blob or OAuth token columns. */
  private static readonly publicSelect = {
    id: true,
    integration_type: true,
    provider: true,
    is_active: true,
    last_synced_at: true,
    created_at: true,
    updated_at: true,
  } as const;

  private async project<T extends PublicRow>(tenantId: string, rows: T[]) {
    const byProvider = await loadDecisionsByProvider(
      this.prisma,
      tenantId,
      rows.map((r) => r.provider),
    );
    const now = new Date();
    return rows.map((r) => ({
      ...r,
      ...projectProvider(byProvider.get(r.provider) ?? [], now),
    }));
  }

  /** List every integration row for the tenant (no secrets, bounded). */
  async list(tenantId: string) {
    const rows = await this.prisma.integration_settings.findMany({
      where: { tenant_id: tenantId },
      select: IntegrationsManagementService.publicSelect,
      orderBy: { created_at: 'desc' },
      take: 100,
    });
    return this.project(tenantId, rows);
  }

  /** One provider's row within the tenant, or null ("not configured"). */
  async getByProvider(tenantId: string, provider: string) {
    const row = await this.prisma.integration_settings.findFirst({
      where: { tenant_id: tenantId, provider },
      select: IntegrationsManagementService.publicSelect,
    });
    if (!row) return null;
    const [view] = await this.project(tenantId, [row]);
    return view;
  }

  /**
   * Enable/disable an owned integration, or declare a binding change.
   * Disabling is containment and is always allowed. Enabling needs a usable,
   * contracted decision (FR-019) and, for SMS, an admitted purpose (FR-017).
   * A binding change invalidates the affected decisions (FR-020).
   */
  async updateById(tenantId: string, id: string, data: IntegrationUpdateInput) {
    const existing = await this.prisma.integration_settings.findFirst({
      where: { id, tenant_id: tenantId },
      select: IntegrationsManagementService.publicSelect,
    });
    if (!existing) {
      throw new NotFoundException('Integration not found');
    }
    const change = bindingChangeOf(existing.provider, data.binding_change);
    if (change) return this.revalidate(tenantId, existing, change, data);
    if (data.is_active === true) {
      const decisions =
        (
          await loadDecisionsByProvider(this.prisma, tenantId, [
            existing.provider,
          ])
        ).get(existing.provider) ?? [];
      const reason = enableDenial(
        decisions,
        existing.integration_type,
        data.purpose,
        new Date(),
      );
      if (reason) {
        throw new DomainException(
          ErrorCode.PROVIDER_OPERATION_NOT_ADMITTED,
          'This provider operation is not admitted',
          { reason },
        );
      }
    }
    const row = await this.write(tenantId, id, data.is_active);
    const [view] = await this.project(tenantId, [row]);
    return view;
  }

  private write(tenantId: string, id: string, isActive?: boolean) {
    return this.prisma.integration_settings.update({
      where: { id, tenant_id: tenantId },
      data: {
        ...(isActive !== undefined ? { is_active: isActive } : {}),
        updated_at: new Date(),
      },
      select: IntegrationsManagementService.publicSelect,
    });
  }

  /**
   * FR-020: invalidate every decision bound to a different account, currency,
   * signing key or API version and report a revalidation-required state.
   * Re-sending the same change touches no row (INVALIDATED rows are skipped),
   * so it is naturally idempotent. Enabling in the same request is refused.
   */
  private async revalidate(
    tenantId: string,
    existing: PublicRow,
    change: ProviderBindingChange,
    data: IntegrationUpdateInput,
  ) {
    if (data.is_active === true) {
      throw new DomainException(
        ErrorCode.PROVIDER_EVIDENCE_STALE,
        'Revalidate the provider decision before enabling',
        { reason: 'decision_invalidated' },
      );
    }
    const invalidated = await this.decisions.invalidateOnChange(
      tenantId,
      change,
      'binding_changed',
    );
    const row =
      data.is_active === false
        ? await this.write(tenantId, existing.id, false)
        : existing;
    const [view] = await this.project(tenantId, [row]);
    const required =
      invalidated > 0 || view.custody_status === 'NEEDS_REVALIDATION';
    return {
      ...view,
      custody_status: required ? 'NEEDS_REVALIDATION' : view.custody_status,
      revalidation_required: required,
      invalidated_decisions: invalidated,
    };
  }

  /**
   * Google Classroom sync (US-73.2). A browser-supplied course list is never
   * accepted as truth: a sync must read the provider server-side with the
   * stored credential through a reviewed adapter. No adapter ships, so it is
   * refused before any read or write; ProviderCustodyAdmissionGuard also
   * closes the route.
   */
  syncGoogleClassroom(_tenantId: string): never {
    throw new DomainException(
      ErrorCode.PROVIDER_OPERATION_NOT_ADMITTED,
      'This provider operation is not admitted',
    );
  }
}
