import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

/**
 * Read/update operations on a tenant's stored integration_settings rows.
 *
 * Split out of IntegrationsCredentialsService (which owns encryption + upsert)
 * to keep each service under the 200-line ceiling. Tenant is always supplied
 * by the controller from the JWT — never trusted from the request body.
 */
@Injectable()
export class IntegrationsManagementService {
  constructor(private readonly prisma: PrismaService) {}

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
    return this.prisma.integration_settings.findFirst({
      where: { tenant_id: tenantId, provider },
      select: IntegrationsManagementService.publicSelect,
    });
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
   * Record a Google Classroom sync: marks the google_classroom integration row
   * active and stamps last_synced_at. The row is created on first sync if the
   * tenant has not yet connected. Returns the synced-course count.
   */
  async syncGoogleClassroom(tenantId: string, courseCount: number) {
    const now = new Date();
    const existing = await this.prisma.integration_settings.findFirst({
      where: {
        tenant_id: tenantId,
        integration_type: 'lms',
        provider: 'google_classroom',
      },
    });

    if (existing) {
      await this.prisma.integration_settings.update({
        where: { id: existing.id },
        data: { is_active: true, last_synced_at: now, updated_at: now },
      });
    } else {
      await this.prisma.integration_settings.create({
        data: {
          tenant_id: tenantId,
          integration_type: 'lms',
          provider: 'google_classroom',
          is_active: true,
          last_synced_at: now,
        },
      });
    }

    return { synced: courseCount, last_synced_at: now };
  }
}
