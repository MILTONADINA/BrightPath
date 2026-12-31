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
import { Request } from 'express';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { RolesOrPlatformOperator } from '../platform/platform-operator-grant.guard';
import {
  TenancyLifecycleLiftRestrictionDto,
  TenancyLifecycleRestrictTenantDto,
} from './dto/tenant-restriction.dto';
import { TenancyLifecycleAuthority } from './tenancy-lifecycle-authority.port';
import { TenantRestrictionService } from './tenant-restriction.service';
import { TenantRestrictionView } from './dto/tenancy-lifecycle-response.dto';

/**
 * BP-TENANT-RESTRICT-001 operator transitions (feature 36 FR-022, LB-06-F10).
 * Control-plane: the tenant is the path subject chosen by an operator holding
 * the separately granted capability plus a purpose-bound step-up.
 */
@ApiTags('Tenancy Lifecycle')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({
  description: 'LIFECYCLE.OPERATION.NOT_GRANTED or LIFECYCLE.STEP_UP.REQUIRED',
})
@ApiNotFoundResponse({ description: 'Tenant or restriction not found' })
@Controller('platform/tenants/:tenantId/restrictions')
@UseGuards(SupabaseGuard, RolesGuard)
@RolesOrPlatformOperator()
export class TenantRestrictionController {
  constructor(
    private readonly authority: TenancyLifecycleAuthority,
    private readonly restrictions: TenantRestrictionService,
  ) {}

  @Post()
  @ApiOperation({
    summary:
      'Restrict or suspend a tenant at an explicit effective time (TENANT_RESTRICT)',
  })
  @ApiParam({ name: 'tenantId', format: 'uuid' })
  @ApiResponse({
    status: 201,
    type: TenantRestrictionView,
    description: 'Restriction recorded (replay returns it)',
  })
  @ApiConflictResponse({
    description: 'TENANT.RESTRICTION.CONFLICT or intent reuse',
  })
  async restrict(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Body() dto: TenancyLifecycleRestrictTenantDto,
    @Req() req: Request,
  ) {
    const actor = requestGrantPrincipalId(req);
    await this.authority.assert(actor, 'tenant.restrict', req);
    return this.restrictions.restrict(tenantId, actor, dto);
  }

  @Post(':restrictionId/lift')
  @ApiOperation({
    summary:
      'Lift a restriction at an explicit effective time (TENANT_RESTRICT_LIFT)',
  })
  @ApiParam({ name: 'tenantId', format: 'uuid' })
  @ApiParam({ name: 'restrictionId', format: 'uuid' })
  @ApiResponse({
    status: 201,
    type: TenantRestrictionView,
    description:
      'Restriction lifted, or the recorded state for a concurrent loser',
  })
  @ApiConflictResponse({ description: 'Intent reuse with a different request' })
  async lift(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Param('restrictionId', ParseUUIDPipe) restrictionId: string,
    @Body() dto: TenancyLifecycleLiftRestrictionDto,
    @Req() req: Request,
  ) {
    const actor = requestGrantPrincipalId(req);
    await this.authority.assert(actor, 'tenant.restrict.lift', req);
    return this.restrictions.lift(tenantId, restrictionId, actor, dto);
  }
}
