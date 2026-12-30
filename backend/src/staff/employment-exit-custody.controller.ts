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
import {
  CreateExitCustodyItemDto,
  ListExitCustodyItemsQueryDto,
} from './dto/employment-exit-custody.dto';
import {
  EmploymentExitWorkItemPageView,
  EmploymentExitWorkItemView,
} from './dto/employment-transition-response.dto';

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
  @ApiResponse({
    status: 201,
    type: EmploymentExitWorkItemView,
    description: 'Created',
  })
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

  @Get(':id/employment-transitions/:transitionId/custody-items')
  @Roles(UserRole.ADMIN)
  @ApiOperation({
    summary:
      "List one exit's custody items separately with their status, so interrupted items resume (at most 100 per page)",
  })
  @ApiResponse({
    status: 400,
    description: 'Invalid pagination or unknown record',
  })
  @ApiResponse({
    status: 200,
    type: EmploymentExitWorkItemPageView,
    description: 'OK',
  })
  listItems(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('transitionId', ParseUUIDPipe) transitionId: string,
    @Query() query: ListExitCustodyItemsQueryDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.custody.list(
      id,
      transitionId,
      requireTenantId(req.user?.tenant_id),
      req.organizationScope ?? NO_STAFF_ORGANIZATION_SCOPE,
      query,
    );
  }

  @Post('employment-exit-items/:itemId/completion')
  @Roles(UserRole.ADMIN)
  @ApiOperation({
    summary: 'Complete one custody work item; completion is recorded once',
  })
  @ApiResponse({ status: 400, description: 'Unknown work item' })
  @ApiResponse({ status: 409, description: 'Concurrent completion' })
  @ApiResponse({
    status: 201,
    type: EmploymentExitWorkItemView,
    description: 'Created',
  })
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
