import { Injectable, NotFoundException, Optional } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { ProviderDecisionsService } from './provider-decisions.service';

/** Decision statuses under which an operator may switch an integration on. */
const ENABLEABLE = new Set(['ENABLED', 'SANDBOX']);

/**
 * Read/update operations on a tenant's stored integration_settings rows.
 *
 * Split out of IntegrationsCredentialsService (which owns encryption + upsert)
 * to keep each service under the 200-line ceiling. Tenant is always supplied
 * by the controller from the JWT — never trusted from the request body.
 */
@Injectable()
export class IntegrationsManagementService {
  constructor(
    private readonly prisma: PrismaService,
    @Optional() private readonly decisions?: ProviderDecisionsService,
  ) {}

  /** FR-019/FR-021: projected custody status; no decision service => CANDIDATE. */
  private async custodyStatus(tenantId: string, provider: string) {
    return this.decisions
      ? this.decisions.status(tenantId, provider)
      : 'CANDIDATE';
  }

  /** Public-safe projection: never leaks the encrypted config blob. */
  private static readonly publicSelect = {
    id: true,
    integration_type: true,
    provider: true,
    is_active: true,
    last_synced_at: true,
    created_at: true,
    updated_at: true,
  } as const;

  /** List every integration row for the tenant (no secrets). */
  async list(tenantId: string) {
    return this.prisma.integration_settings.findMany({
      where: { tenant_id: tenantId },
      select: IntegrationsManagementService.publicSelect,
      orderBy: { created_at: 'desc' },
      take: 100,
    });
  }

  /**
   * Fetch the single integration row for a provider within the tenant.
   * Returns null (caller renders the "not connected" state) when absent.
   */
  async getByProvider(tenantId: string, provider: string) {
    const row = await this.prisma.integration_settings.findFirst({
      where: { tenant_id: tenantId, provider },
      select: IntegrationsManagementService.publicSelect,
    });
    if (!row) return null;
    return {
      ...row,
      custody_status: await this.custodyStatus(tenantId, provider),
    };
  }

  /**
   * Toggle / patch a single integration row by id, scoped to the tenant so a
   * caller can never flip another tenant's integration. Throws 404 otherwise.
   */
  async updateById(
    tenantId: string,
    id: string,
    data: { is_active?: boolean },
  ) {
    const existing = await this.prisma.integration_settings.findFirst({
      where: { id, tenant_id: tenantId },
    });
    if (!existing) {
      throw new NotFoundException('Integration not found');
    }
    // API Requirements: enabling is denied without a current decision
    // (FR-019); disabling is containment and always allowed.
    if (
      data.is_active === true &&
      !ENABLEABLE.has(await this.custodyStatus(tenantId, existing.provider))
    ) {
      throw new DomainException(
        ErrorCode.PROVIDER_OPERATION_NOT_ADMITTED,
        'This provider operation is not admitted',
      );
    }
    return this.prisma.integration_settings.update({
      where: { id },
      data: {
        ...(data.is_active !== undefined ? { is_active: data.is_active } : {}),
        updated_at: new Date(),
      },
      select: IntegrationsManagementService.publicSelect,
    });
  }

  /**
   * Google Classroom sync (feature 73 US-73.2). The browser-supplied course
   * list is no longer accepted as truth: a sync must read the provider
   * server-side with the stored credential through a reviewed adapter. No
   * such adapter ships (no live provider calls), so the operation is refused
   * before any write; the route is also closed by ProviderCustodyAdmissionGuard.
   */
  syncGoogleClassroom(_tenantId: string): never {
    throw new DomainException(
      ErrorCode.PROVIDER_OPERATION_NOT_ADMITTED,
      'This provider operation is not admitted',
    );
  }
}
