import { ReplayedThrough } from '../common/interceptors/idempotency.interceptor';
import { ownerReplay } from './owner-lifecycle.helper';
import { beforeWrite } from '../common/errors/before-write.helper';
import { requestGrantPrincipalId } from '../common/request-identity';
import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiConflictResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOperation,
  ApiOkResponse,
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
import {
  TenancyLifecycleMoveSchoolDto,
  TenancyLifecycleSchoolMoveResponseDto,
  TenancyLifecycleSchoolTopologyPageDto,
  TenancyLifecycleSchoolTopologyQueryDto,
} from './dto/school-move.dto';
import { SchoolMoveService } from './school-move.service';
import { TenancyLifecycleAuthority } from './tenancy-lifecycle-authority.port';
import { AdmitsRecordedTenantOwner } from '../auth/role-grants/recorded-owner-route.helper';

/**
 * BP-SCHOOL-MOVE-001 (feature 36 FR-015): move a leaf school between group
 * roots of the caller's own (server-derived) tenant. Requires the separately
 * granted `school.move` capability (deny-by-default; LB-04 has no production
 * journey) plus authority over source and destination.
 */
@ApiTags('Organization')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({
  description:
    'LIFECYCLE.OPERATION.NOT_GRANTED, or authority over the leaf, source or destination is missing',
})
@ApiNotFoundResponse({
  description: 'School or destination group not found in the caller tenant',
})
@Controller('organization')
@UseGuards(SupabaseGuard, RolesGuard)
@Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.OWNER, UserRole.ORG_ADMIN)
@AdmitsRecordedTenantOwner()
export class SchoolMoveController {
  constructor(
    private readonly authority: TenancyLifecycleAuthority,
    private readonly moves: SchoolMoveService,
  ) {}

  @Get('school-topology')
  @ApiOperation({
    summary:
      'Bounded page of the caller tenant topology within the caller scope (for the move and transfer screens)',
  })
  @ApiOkResponse({ type: TenancyLifecycleSchoolTopologyPageDto })
  async topology(
    @Query() query: TenancyLifecycleSchoolTopologyQueryDto,
    @Req() req: RoleScopedRequest & Request,
  ): Promise<TenancyLifecycleSchoolTopologyPageDto> {
    const actor = requestGrantPrincipalId(req);
    // Part of the move and transfer operations: readable only with one of
    // their grants (both deny-by-default).
    await this.authority
      .assertGranted(actor, 'school.move', req)
      .catch(() =>
        this.authority.assertGranted(actor, 'staff.school.transfer', req),
      );
    return this.moves.topology(
      requireTenantId(req.user?.tenant_id),
      req.organizationScope,
      query.after,
      query.limit,
    );
  }

  @ReplayedThrough(ownerReplay)
  @Post('schools/:id/move')
  @ApiOperation({
    summary:
      'Move a leaf school to another group root in the same tenant (SCHOOL_MOVE)',
  })
  @ApiParam({ name: 'id', format: 'uuid', description: 'Leaf organization id' })
  @ApiResponse({
    status: 201,
    type: TenancyLifecycleSchoolMoveResponseDto,
    description:
      'Move committed (a replay of the same intent returns the same move)',
  })
  @ApiConflictResponse({
    description:
      'SCHOOL.MOVE.TOPOLOGY_INVALID, SCHOOL.MOVE.CONFLICT, SCHOOL.PAIR.CONFLICT or LIFECYCLE.INTENT.CONFLICT',
  })
  async move(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: TenancyLifecycleMoveSchoolDto,
    @Req() req: RoleScopedRequest & Request,
  ): Promise<TenancyLifecycleSchoolMoveResponseDto> {
    const actor = requestGrantPrincipalId(req);
    await beforeWrite(() =>
      this.authority.assertGranted(actor, 'school.move', req),
    );
    return this.moves.move(
      requireTenantId(req.user?.tenant_id),
      id,
      actor,
      req.organizationScope,
      dto,
    );
  }
}
