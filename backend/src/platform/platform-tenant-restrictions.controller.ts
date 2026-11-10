import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { Request } from 'express';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { PlatformTenantRestrictionsService } from './platform-tenant-restrictions.service';
import { TenantRestrictionTransitionDto } from './dto/tenant-restriction-transition.dto';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { requireActorId } from '../common/require-actor-id';

/**
 * feature-36 FR-022 (BP-TENANT-RESTRICT-001, LB-06-F10). Two separately
 * catalogued operator transitions: tenant.restrict and tenant.restrict.lift.
 */
@ApiTags('Platform Admin')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('platform/tenants/:id/restrictions')
@UseGuards(SupabaseGuard, RolesGuard)
export class PlatformTenantRestrictionsController {
  constructor(
    private readonly restrictions: PlatformTenantRestrictionsService,
  ) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary:
      'Restrict a tenant at an explicit effective time (operator tenant.restrict)',
  })
  @Roles(UserRole.PLATFORM_ADMIN)
  async restrict(
    @Req() req: Request,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: TenantRestrictionTransitionDto,
  ) {
    return this.restrictions.restrict(id, requireActorId(req.user?.sub), dto);
  }

  @Post(':rid/lift')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary:
      'Lift a restriction at an explicit effective time (operator tenant.restrict.lift)',
  })
  @Roles(UserRole.PLATFORM_ADMIN)
  async lift(
    @Req() req: Request,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('rid', ParseUUIDPipe) rid: string,
    @Body() dto: TenantRestrictionTransitionDto,
  ) {
    return this.restrictions.lift(id, rid, requireActorId(req.user?.sub), dto);
  }
}
