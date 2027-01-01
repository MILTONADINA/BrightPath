import { ReplayedThrough } from '../common/interceptors/idempotency.interceptor';
import { ownerReplay } from './owner-lifecycle.helper';
import { beforeWrite } from '../common/errors/before-write.helper';
import { requestGrantPrincipalId } from '../common/request-identity';
import {
  Body,
  Controller,
  Get,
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
  ApiOkResponse,
  ApiOperation,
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
  TenancyLifecycleStaffTransferDto,
  TenancyLifecycleStaffTransferResponseDto,
  TenancyLifecycleTransferCandidatesPageDto,
  TenancyLifecycleTransferCandidatesQueryDto,
} from './dto/staff-transfer.dto';
import { StaffTransferService } from './staff-transfer.service';
import { TenancyLifecycleAuthority } from './tenancy-lifecycle-authority.port';
import { AdmitsRecordedTenantOwner } from '../auth/role-grants/recorded-owner-route.helper';

/**
 * BP-STAFF-SCHOOL-TRANSFER-001 (feature 36 FR-017): transfer staff between
 * sibling schools of the caller's own (server-derived) tenant. Requires the
 * separately granted `staff.school.transfer` capability (deny-by-default) plus
 * authority over both schools.
 */
@ApiTags('Organization')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({
  description:
    'LIFECYCLE.OPERATION.NOT_GRANTED, or authority over the source or destination school is missing',
})
@ApiNotFoundResponse({
  description: 'Staff member or school not found in the caller tenant',
})
@Controller('organization/staff-transfers')
@UseGuards(SupabaseGuard, RolesGuard)
@Roles(UserRole.ADMIN, UserRole.PRINCIPAL, UserRole.OWNER, UserRole.ORG_ADMIN)
@AdmitsRecordedTenantOwner()
export class StaffTransferController {
  constructor(
    private readonly authority: TenancyLifecycleAuthority,
    private readonly transfers: StaffTransferService,
  ) {}

  @Get('candidates')
  @ApiOperation({
    summary: 'List the staff of the source school to choose from (FR-017a)',
  })
  @ApiOkResponse({ type: TenancyLifecycleTransferCandidatesPageDto })
  async candidates(
    @Query() query: TenancyLifecycleTransferCandidatesQueryDto,
    @Req() req: RoleScopedRequest & Request,
  ): Promise<TenancyLifecycleTransferCandidatesPageDto> {
    const actor = requestGrantPrincipalId(req);
    await this.authority.assertGranted(actor, 'staff.school.transfer', req);
    return this.transfers.candidates(
      requireTenantId(req.user?.tenant_id),
      req.organizationScope,
      query,
    );
  }

  @ReplayedThrough(ownerReplay)
  @Post()
  @ApiOperation({
    summary:
      'Transfer a staff member to a sibling school (STAFF_SCHOOL_TRANSFER)',
  })
  @ApiResponse({
    status: 201,
    type: TenancyLifecycleStaffTransferResponseDto,
    description:
      'Transfer committed (a replay of the same intent returns the same transition)',
  })
  @ApiConflictResponse({
    description:
      'STAFF.TRANSFER.NOT_SIBLING, STAFF.TRANSFER.SCHOOL_ARCHIVED, STAFF.TRANSFER.CONFLICT, STAFF.TRANSFER.PRINCIPAL_ASSIGNED, SCHOOL.PAIR.CONFLICT or LIFECYCLE.INTENT.CONFLICT',
  })
  async transfer(
    @Body() dto: TenancyLifecycleStaffTransferDto,
    @Req() req: RoleScopedRequest & Request,
  ): Promise<TenancyLifecycleStaffTransferResponseDto> {
    const actor = requestGrantPrincipalId(req);
    await beforeWrite(() =>
      this.authority.assertGranted(actor, 'staff.school.transfer', req),
    );
    return this.transfers.transfer(
      requireTenantId(req.user?.tenant_id),
      actor,
      req.organizationScope,
      dto,
    );
  }
}
