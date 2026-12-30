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
import { EmploymentComplaintCaseService } from './employment-complaint-case.service';
import { RouteEmploymentComplaintDto } from './dto/employment-complaint-case.dto';
import { EmploymentComplaintRoutingView } from './dto/employment-case-response.dto';

/**
 * feature-16 FR-010: route a protected complaint to a restricted reviewer. Only an
 * admin acting within the resolved school scope may route; the service adds the
 * reviewer conflict check and the case-state transition check.
 */
@ApiTags('Staff')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('staff')
@UseGuards(SupabaseGuard, RolesGuard)
export class EmploymentComplaintCaseController {
  constructor(private readonly cases: EmploymentComplaintCaseService) {}

  @Post('employment-complaints/:id/routing')
  @Roles(UserRole.ADMIN)
  @ApiOperation({
    summary:
      'Route a received complaint to a restricted reviewer; returns confidentiality and retaliation notices and creates no finding or sanction',
  })
  @ApiResponse({ status: 400, description: 'Invalid input or unknown record' })
  @ApiResponse({
    status: 403,
    description: 'Not scoped to the complaint school',
  })
  @ApiResponse({ status: 409, description: 'Intent id reuse conflict' })
  @ApiResponse({
    status: 422,
    description: 'Case state does not allow routing, or reviewer is conflicted',
  })
  @ApiResponse({
    status: 201,
    type: EmploymentComplaintRoutingView,
    description: 'Created',
  })
  route(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RouteEmploymentComplaintDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.cases.route(
      id,
      requireTenantId(req.user?.tenant_id),
      req.organizationScope ?? NO_STAFF_ORGANIZATION_SCOPE,
      dto,
      requireActorId(req.user?.sub),
    );
  }
}
