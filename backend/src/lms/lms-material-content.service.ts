import { Injectable, NotFoundException } from '@nestjs/common';
import { externalResourceState } from '../common/graph-lms-content-policy-helper';
import type { AppRole } from '../auth/app-roles';
import { APP_ROLES } from '../auth/app-roles';
import { PrismaService } from '../prisma/prisma.service';
import {
  hasTenantMaterialAccess,
  materialAccessWhereForCaller,
} from './lms-material-access.helper';
import { guardianGrantedProjections } from './lms-guardian-grant.helper';
import { loadExternalRegistry } from './lms-content-config.helper';
import type { LmsMaterialContentDto } from './dto/lms-material-content.dto';

/**
 * US-66.5: every read re-derives the caller's audience from CURRENT relationships
 * (enrolment, guardian link + grant) and the material's CURRENT publication state.
 * A removed learner, a removed guardian relationship or a withdrawn material all
 * answer the same 404, so neither content nor existence is disclosed.
 */
@Injectable()
export class LmsMaterialContentService {
  constructor(private readonly prisma: PrismaService) {}

  async read(params: {
    tenantId: string;
    userId: string;
    roles: AppRole[];
    materialId: string;
  }): Promise<LmsMaterialContentDto> {
    const { tenantId, userId, roles, materialId } = params;
    const access = await materialAccessWhereForCaller(
      this.prisma,
      userId,
      tenantId,
      roles,
    );
    if (access.length === 0) throw new NotFoundException('Material not found');
    const material = await this.prisma.course_materials.findFirst({
      where: { id: materialId, tenant_id: tenantId, AND: [{ OR: access }] },
    });
    if (!material) throw new NotFoundException('Material not found');
    const guardian =
      roles.includes(APP_ROLES.PARENT) && !hasTenantMaterialAccess(roles)
        ? (await guardianGrantedProjections(this.prisma, tenantId, userId)).get(
            material.id,
          )
        : undefined;
    const projection = guardian === 'summary' ? 'summary' : 'content';
    const external = material.external_url;
    const label =
      external && projection === 'content'
        ? externalResourceState(
            external,
            await loadExternalRegistry(
              this.prisma,
              tenantId,
              material.organization_id,
            ),
          )
        : null;
    return {
      id: material.id,
      title: material.title,
      description: material.description,
      category: material.category,
      material_type: material.material_type,
      publication_state: material.publication_state,
      projection,
      external_url: label && label.state === 'available' ? external : null,
      external_resource_state: label ? label.state : 'none',
      alternative_url: label?.alternative_url ?? null,
    };
  }
}
