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
  ApiForbiddenResponse,
  ApiOperation,
  ApiResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { type RoleScopedRequest, RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { requireTenantId } from '../common/require-tenant-id';
import { requireActorId } from '../common/require-actor-id';
import { NO_STAFF_ORGANIZATION_SCOPE } from './staff-organization-scope.helper';
import { EmploymentAppealService } from './employment-appeal.service';
import {
  CreateEmploymentAppealDto,
  CreateEmploymentRestorationDto,
  ResolveEmploymentAppealDto,
} from './dto/employment-appeal.dto';
import {
  EmploymentAppealView,
  EmploymentRestorationView,
} from './dto/employment-case-response.dto';

/**
 * feature-16 US-16.4: appeal, independent review and restoration. Authority comes
 * from the guard-resolved school scope; the deciding and opening actors are
 * excluded at effect time (FR-020).
 */
@ApiTags('Staff')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('staff')
@UseGuards(SupabaseGuard, RolesGuard)
export class EmploymentAppealController {
  constructor(private readonly appeals: EmploymentAppealService) {}

  @Post(':id/employment-appeals')
  @Roles(UserRole.ADMIN)
  @ApiOperation({
    summary:
      'Open an appeal against an employment transition; the deciding actor is refused',
  })
  @ApiResponse({ status: 400, description: 'Invalid input or unknown record' })
  @ApiResponse({ status: 403, description: 'Deciding actor may not appeal' })
  @ApiResponse({ status: 409, description: 'Intent id reuse conflict' })
  @ApiResponse({
    status: 201,
    type: EmploymentAppealView,
    description: 'Created',
  })
  openAppeal(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CreateEmploymentAppealDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.appeals.open(
      id,
      requireTenantId(req.user?.tenant_id),
      req.organizationScope ?? NO_STAFF_ORGANIZATION_SCOPE,
      dto,
      requireActorId(req.user?.sub),
    );
  }

  @Post('employment-appeals/:appealId/resolution')
  @Roles(UserRole.ADMIN)
  @ApiOperation({
    summary:
      'Record the independent reviewer outcome of an employment appeal (once)',
  })
  @ApiResponse({ status: 400, description: 'Unknown appeal' })
  @ApiResponse({ status: 403, description: 'Reviewer is not independent' })
  @ApiResponse({ status: 409, description: 'Conflicting outcome' })
  @ApiResponse({
    status: 201,
    type: EmploymentAppealView,
    description: 'Created',
  })
  resolveAppeal(
    @Param('appealId', ParseUUIDPipe) appealId: string,
    @Body() dto: ResolveEmploymentAppealDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.appeals.resolve(
      appealId,
      requireTenantId(req.user?.tenant_id),
      req.organizationScope ?? NO_STAFF_ORGANIZATION_SCOPE,
      dto,
      requireActorId(req.user?.sub),
    );
  }

  @Post('employment-appeals/:appealId/restoration')
  @Roles(UserRole.ADMIN)
  @ApiOperation({
    summary:
      'Record a restoration linked to an upheld appeal; does not recreate revoked grants',
  })
  @ApiResponse({ status: 422, description: 'Appeal is not upheld' })
  @ApiResponse({ status: 403, description: 'Deciding actor may not restore' })
  @ApiResponse({ status: 409, description: 'Restoration already recorded' })
  @ApiResponse({
    status: 201,
    type: EmploymentRestorationView,
    description: 'Created',
  })
  recordRestoration(
    @Param('appealId', ParseUUIDPipe) appealId: string,
    @Body() dto: CreateEmploymentRestorationDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.appeals.restore(
      appealId,
      requireTenantId(req.user?.tenant_id),
      req.organizationScope ?? NO_STAFF_ORGANIZATION_SCOPE,
      dto,
      requireActorId(req.user?.sub),
    );
  }
}
