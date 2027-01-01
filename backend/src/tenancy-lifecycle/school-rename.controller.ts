import { ReplayedThrough } from '../common/interceptors/idempotency.interceptor';
import { ownerReplay } from './owner-lifecycle.helper';
import { beforeWrite } from '../common/errors/before-write.helper';
import { requestGrantPrincipalId } from '../common/request-identity';
import {
  Body,
  Controller,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiConflictResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { Request } from 'express';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { requireTenantId } from '../common/require-tenant-id';
import { TenancyLifecycleRenameSchoolDto } from './dto/school-rename.dto';
import { SchoolRenameService } from './school-rename.service';
import { TenancyLifecycleAuthority } from './tenancy-lifecycle-authority.port';
import { SchoolNameVersionView } from './dto/tenancy-lifecycle-response.dto';
import { AdmitsRecordedTenantOwner } from '../auth/role-grants/recorded-owner-route.helper';

/**
 * BP-SCHOOL-RENAME-001 (feature 36 FR-016): append a display-name version for
 * a leaf school in the caller's own tenant (server-derived) and leaf scope.
 */
@ApiTags('Organization')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({
  description: 'Outside leaf scope or LIFECYCLE.OPERATION.NOT_GRANTED',
})
@ApiNotFoundResponse({ description: 'School not found in the caller tenant' })
@Controller('organization/schools')
@UseGuards(SupabaseGuard, RolesGuard)
@Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.OWNER, UserRole.ORG_ADMIN)
@AdmitsRecordedTenantOwner()
export class SchoolRenameController {
  constructor(
    private readonly authority: TenancyLifecycleAuthority,
    private readonly renames: SchoolRenameService,
  ) {}

  @ReplayedThrough(ownerReplay)
  @Post(':id/name-versions')
  @ApiOperation({
    summary:
      'Rename a school by appending a display-name version (SCHOOL_RENAME)',
  })
  @ApiParam({ name: 'id', format: 'uuid', description: 'Leaf organization id' })
  @ApiResponse({
    status: 201,
    type: SchoolNameVersionView,
    description: 'Version appended (replay returns the same version)',
  })
  @ApiConflictResponse({
    description: 'SCHOOL.NAME.VERSION_CONFLICT or intent reuse',
  })
  async rename(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: TenancyLifecycleRenameSchoolDto,
    @Req() req: RoleScopedRequest & Request,
  ) {
    const actor = requestGrantPrincipalId(req);
    await beforeWrite(() =>
      this.authority.assertGranted(actor, 'school.rename', req),
    );
    return this.renames.rename(
      requireTenantId(req.user?.tenant_id),
      id,
      actor,
      req.organizationScope,
      dto,
    );
  }
}
