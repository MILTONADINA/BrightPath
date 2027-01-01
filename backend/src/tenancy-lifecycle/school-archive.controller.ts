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
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiHeader,
  ApiNotFoundResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { Request } from 'express';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { requireTenantId } from '../common/require-tenant-id';
import {
  TenancyLifecycleArchiveSchoolDto,
  TenancyLifecycleSchoolArchiveResponseDto,
} from './dto/school-archive.dto';
import { SchoolArchiveService } from './school-archive.service';
import { TenancyLifecycleAuthority } from './tenancy-lifecycle-authority.port';
import { AdmitsRecordedTenantOwner } from '../auth/role-grants/recorded-owner-route.helper';

/**
 * BP-SCHOOL-ARCHIVE-001 (feature 36 FR-013): archive a leaf school in the
 * caller's own (server-derived) tenant and leaf scope as its own transition.
 * Requires `school.archive` plus a purpose-bound step-up (deny-by-default).
 */
@ApiTags('Organization')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({
  description:
    'LIFECYCLE.OPERATION.NOT_GRANTED, LIFECYCLE.STEP_UP.REQUIRED, or outside the leaf scope',
})
@ApiNotFoundResponse({ description: 'School not found in the caller tenant' })
@Controller('organization/schools')
@UseGuards(SupabaseGuard, RolesGuard)
@Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.OWNER, UserRole.ORG_ADMIN)
@AdmitsRecordedTenantOwner()
export class SchoolArchiveController {
  constructor(
    private readonly authority: TenancyLifecycleAuthority,
    private readonly archives: SchoolArchiveService,
  ) {}

  @ReplayedThrough(ownerReplay)
  @Post(':id/archive')
  @ApiOperation({
    summary:
      'Archive a leaf school; blocks only the mapped new operations and keeps all history (SCHOOL_ARCHIVE)',
  })
  @ApiParam({ name: 'id', format: 'uuid', description: 'Leaf organization id' })
  @ApiHeader({
    name: 'Idempotency-Key',
    required: true,
    description:
      'Bound to the body intent_id by the shared IdempotencyInterceptor',
  })
  @ApiCreatedResponse({
    type: TenancyLifecycleSchoolArchiveResponseDto,
    description:
      'Archive recorded (a replay of the same intent returns the same archive)',
  })
  @ApiConflictResponse({
    description:
      'SCHOOL.ARCHIVE.CONFLICT, SCHOOL.ARCHIVE.TOPOLOGY_INVALID, SCHOOL.PAIR.CONFLICT or LIFECYCLE.INTENT.CONFLICT',
  })
  async archive(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: TenancyLifecycleArchiveSchoolDto,
    @Req() req: RoleScopedRequest & Request,
  ): Promise<TenancyLifecycleSchoolArchiveResponseDto> {
    const actor = requestGrantPrincipalId(req);
    await beforeWrite(() =>
      this.authority.assert(actor, 'school.archive', req),
    );
    return this.archives.archive(
      requireTenantId(req.user?.tenant_id),
      id,
      actor,
      req.organizationScope,
      dto,
    );
  }
}
