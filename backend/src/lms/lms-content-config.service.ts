import { Injectable } from '@nestjs/common';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';
import type { LmsCapability } from '../common/capabilities/lms-content.capabilities';
import { validateExternalResource } from '../common/graph-lms-content-policy-helper';
import {
  loadEnabledLmsCapabilities,
  loadExternalRegistry,
} from './lms-content-config.helper';
import type { LmsExternalResourceValidationDto } from './dto/lms-content-config.dto';

/**
 * Read-only LMS configuration: which operations the admitted release profile
 * enables, and advisory validation of an external link against the approved
 * registry. Neither can enable anything, and the URL is never fetched.
 */
@Injectable()
export class LmsContentConfigService {
  constructor(private readonly prisma: PrismaService) {}

  /** Capabilities enabled for the caller's tenant; an empty list means none. */
  async capabilities(tenantId: string): Promise<LmsCapability[]> {
    return loadEnabledLmsCapabilities(this.prisma, tenantId, null);
  }

  /**
   * Check a link against the approved registry of every school the caller may
   * author for. A school outside that scope contributes no entries; the create
   * route re-validates against the anchor's school.
   */
  async validateExternal(
    tenantId: string,
    scope: ActorOrganizationScope,
    externalUrl: string,
  ): Promise<LmsExternalResourceValidationDto> {
    const schools = scope.tenantWide
      ? await this.tenantSchools(tenantId)
      : scope.organizationIds;
    const registries = await Promise.all(
      schools.map((school) =>
        loadExternalRegistry(this.prisma, tenantId, school),
      ),
    );
    const verdict = validateExternalResource(externalUrl, registries.flat());
    return verdict.ok
      ? { accepted: true, reason: null, normalized_url: verdict.value.url }
      : { accepted: false, reason: verdict.refusal, normalized_url: null };
  }

  private async tenantSchools(tenantId: string): Promise<string[]> {
    const rows = await this.prisma.organizations.findMany({
      where: { tenant_id: tenantId },
      select: { id: true },
      orderBy: { id: 'asc' },
      take: 200,
    });
    return rows.map((row) => row.id);
  }
}
