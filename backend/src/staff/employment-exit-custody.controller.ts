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
import { EmploymentExitCustodyService } from './employment-exit-custody.service';
import { CreateExitCustodyItemDto } from './dto/employment-exit-custody.dto';

/**
 * feature-16 US-16.6: exit custody work items (asset return, handover, retention,
 * payslip access, disputed debt and missing asset records). Admin-only HR authority
 * within the resolved school scope (FR-020).
 */
@ApiTags('Staff')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('staff')
@UseGuards(SupabaseGuard, RolesGuard)
export class EmploymentExitCustodyController {
  constructor(private readonly custody: EmploymentExitCustodyService) {}

  @Post(':id/employment-transitions/:transitionId/custody-items')
  @Roles(UserRole.ADMIN)
  @ApiOperation({
    summary:
      'Open one resumable custody work item for an effective exit; record-only, never a wage hold',
  })
  @ApiResponse({ status: 400, description: 'Invalid input or unknown record' })
  @ApiResponse({ status: 422, description: 'The exit is not yet effective' })
  @ApiResponse({ status: 409, description: 'Intent id reuse conflict' })
  openItem(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('transitionId', ParseUUIDPipe) transitionId: string,
    @Body() dto: CreateExitCustodyItemDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.custody.open(
      id,
      transitionId,
      requireTenantId(req.user?.tenant_id),
      req.organizationScope ?? NO_STAFF_ORGANIZATION_SCOPE,
      dto,
      requireActorId(req.user?.sub),
    );
  }

  @Post('employment-exit-items/:itemId/completion')
  @Roles(UserRole.ADMIN)
  @ApiOperation({
    summary: 'Complete one custody work item; completion is recorded once',
  })
  @ApiResponse({ status: 400, description: 'Unknown work item' })
  @ApiResponse({ status: 409, description: 'Concurrent completion' })
  completeItem(
    @Param('itemId', ParseUUIDPipe) itemId: string,
    @Req() req: RoleScopedRequest,
  ) {
    return this.custody.complete(
      itemId,
      requireTenantId(req.user?.tenant_id),
      req.organizationScope ?? NO_STAFF_ORGANIZATION_SCOPE,
      requireActorId(req.user?.sub),
    );
  }
}
