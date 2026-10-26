import {
  Controller,
  Delete,
  Param,
  ParseUUIDPipe,
  UseGuards,
  Req,
  HttpCode,
  HttpStatus,
  Logger,
  ConflictException,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiOkResponse,
  ApiParam,
  ApiBearerAuth,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
  ApiBadRequestResponse,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import type { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseService } from '../supabase/supabase.service';
import type { RoleScopedRequest } from '../auth/roles.guard';
import {
  removeMaterialEvidence,
  type MaterialFileRow,
} from './material-evidence.helper';
import { LMS_MATERIAL_AUTHOR_ROLES } from './lms-access-roles';
import {
  authorizeLmsMaterialTarget,
  lmsMaterialIdentityWhere,
} from './lms-material-authorization.helper';
import {
  MaterialDeletedResponseDto,
  MaterialFileRemovedResponseDto,
} from './dto/course-material-response.dto';
import { requireTenantId } from '../common/require-tenant-id';
import { requireActorId } from '../common/require-actor-id';

/**
 * LmsMaterialsController — write/management operations on course materials.
 *
 * Split out of LmsController (150-line ceiling). Tenant comes from the JWT.
 *
 * INV-STORAGE-006: both delete routes retire the bound canonical record in
 * the same transaction as the row/pointer change (the retention reaper owns
 * its bytes), purge a legacy object fail-closed first, and never purge bytes
 * another record owns — older rows hold a client-supplied locator.
 */
@ApiTags('LMS')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@ApiBadRequestResponse({ description: 'Invalid material id' })
@Controller('lms')
@UseGuards(SupabaseGuard, RolesGuard)
export class LmsMaterialsController {
  private readonly logger = new Logger(LmsMaterialsController.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly supabase: SupabaseService,
  ) {}

  /** Retire / legacy-purge / keep, then apply the row change — one tx. */
  private withEvidenceRemoved(
    material: MaterialFileRow,
    change: (tx: Prisma.TransactionClient) => Promise<{ count: number }>,
  ): Promise<void> {
    return this.prisma.$transaction(
      async (tx) => {
        const deps = { client: this.supabase.getClient(), logger: this.logger };
        await removeMaterialEvidence(tx, deps, material);
        if ((await change(tx)).count !== 1) {
          throw new ConflictException('Course material scope changed');
        }
      },
      { timeout: 15_000 },
    );
  }

  /** DELETE /api/v1/lms/materials/:id — permanent, tenant-scoped. */
  @Delete('materials/:id')
  @HttpCode(HttpStatus.OK)
  @Roles(...LMS_MATERIAL_AUTHOR_ROLES)
  @ApiOperation({ summary: 'Delete a course material' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({ type: MaterialDeletedResponseDto })
  @ApiResponse({ status: 404, description: 'Course material not found' })
  @ApiResponse({ status: 409, description: 'Course material scope changed' })
  async deleteMaterial(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: RoleScopedRequest,
  ): Promise<{ id: string; deleted: true }> {
    const tenantId = requireTenantId(req.user?.tenant_id);
    const material = await authorizeLmsMaterialTarget(this.prisma, {
      materialId: id,
      tenantId,
      userId: requireActorId(req.user?.sub),
      authorizedRoleRows: req.authorizedRoleRows ?? [],
      requireOwner: true,
    });
    await this.withEvidenceRemoved(material, (tx) =>
      tx.course_materials.deleteMany({
        where: lmsMaterialIdentityWhere(material),
      }),
    );
    return { id, deleted: true };
  }

  /** DELETE /api/v1/lms/materials/:id/file — detach the file, keep the row. */
  @Delete('materials/:id/file')
  @HttpCode(HttpStatus.OK)
  @Roles(...LMS_MATERIAL_AUTHOR_ROLES)
  @ApiOperation({ summary: 'Remove the file attached to a course material' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({ type: MaterialFileRemovedResponseDto })
  @ApiResponse({ status: 404, description: 'Course material not found' })
  @ApiResponse({ status: 409, description: 'Course material scope changed' })
  async deleteMaterialFile(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: RoleScopedRequest,
  ): Promise<{ id: string; file_url: null }> {
    const tenantId = requireTenantId(req.user?.tenant_id);
    const material = await authorizeLmsMaterialTarget(this.prisma, {
      materialId: id,
      tenantId,
      userId: requireActorId(req.user?.sub),
      authorizedRoleRows: req.authorizedRoleRows ?? [],
      requireOwner: true,
    });
    await this.withEvidenceRemoved(material, (tx) =>
      tx.course_materials.updateMany({
        where: {
          ...lmsMaterialIdentityWhere(material),
          file_url: material.file_url,
        },
        data: { file_url: null, updated_at: new Date() },
      }),
    );
    return { id, file_url: null };
  }
}
