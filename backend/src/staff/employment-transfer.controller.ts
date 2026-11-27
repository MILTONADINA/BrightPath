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
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOperation,
  ApiResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { type RoleScopedRequest, RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { requireTenantId } from '../common/require-tenant-id';
import { requireActorId } from '../common/require-actor-id';
import { rolesForEmploymentCapability as rolesFor } from '../common/capabilities/employment.capabilities';
import { NO_STAFF_ORGANIZATION_SCOPE } from './staff-organization-scope.helper';
import { EmploymentTransferService } from './employment-transfer.service';
import {
  EmploymentTransferRecordDto,
  EmploymentTransferResultDto,
} from './dto/employment-transfer.dto';

/**
 * feature-16 FR-018 / US-16.5: record an employment transfer between schools as its
 * own record. The legacy PATCH /staff/:id cannot transfer terms or compensation.
 */
@ApiTags('Staff')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('staff')
@UseGuards(SupabaseGuard, RolesGuard)
export class EmploymentTransferController {
  constructor(private readonly transfers: EmploymentTransferService) {}

  @Post(':id/employment-transfers')
  @Roles(...rolesFor('employment.transfer.record'))
  @ApiOperation({
    summary:
      'Record an attributable employment transfer under current source and destination authority; moves no terms or pay',
  })
  @ApiCreatedResponse({ type: EmploymentTransferResultDto })
  @ApiResponse({
    status: 400,
    description: 'Invalid input or the destination equals the source',
  })
  @ApiNotFoundResponse({
    description: 'Staff member or destination school not found',
  })
  @ApiResponse({ status: 409, description: 'Intent id reuse conflict' })
  @ApiResponse({
    status: 422,
    description:
      'EMPLOYMENT.TRANSFER.GATES_MISSING; details.missing_gates enumerates the unmet gates',
  })
  record(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: EmploymentTransferRecordDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.transfers.record(
      id,
      requireTenantId(req.user?.tenant_id),
      req.organizationScope ?? NO_STAFF_ORGANIZATION_SCOPE,
      dto,
      requireActorId(req.user?.sub),
    );
  }
}
