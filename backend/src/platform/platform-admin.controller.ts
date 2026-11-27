import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Param,
  Query,
  UseGuards,
  Req,
  ParseUUIDPipe,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { Request } from 'express';
import { PlatformService } from './platform.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { ReviewTransferRequestDto } from './dto/review-transfer-request.dto';
import {
  UpdateSupportTicketDto,
  UpdateScheduledJobDto,
} from './dto/update-tenant.dto';
import { PlatformPaginationQueryDto } from './dto/platform-tenants-query.dto';
import { TransferRequestsQueryDto } from './dto/transfer-requests-query.dto';
import { PlatformTransferRequestPageResponseDto } from './dto/transfer-request-response.dto';
import { SupportTicketsQueryDto } from './dto/support-tickets-query.dto';
import { requireActorId } from '../common/require-actor-id';
import { CrossTenantResourceTarget } from '../auth/cross-tenant-resource-target.decorator';
import { AuditDisclosureGuard, AuditDisclosureRoute } from '../audit/audit-disclosure.guard';

@ApiTags('Platform Admin')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('platform')
@UseGuards(SupabaseGuard, RolesGuard)
export class PlatformAdminController {
  constructor(private readonly platformService: PlatformService) {}

  @Get('support-tickets')
  @ApiOperation({ summary: 'List support tickets' })
  @Roles()
  async getSupportTickets(@Query() query: SupportTicketsQueryDto) {
    return this.platformService.getSupportTickets(query);
  }

  @Patch('support-tickets/:id')
  @ApiOperation({ summary: 'Update a support ticket' })
  @Roles()
  updateSupportTicket(
    @Req() req: Request,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: UpdateSupportTicketDto,
  ) {
    return this.platformService.updateSupportTicket(
      id,
      data as unknown as Record<string, unknown>,
      requireActorId(req.user?.sub),
    );
  }

  @Get('audit-logs')
  @ApiOperation({ summary: 'Get platform audit logs' })
  // Feature 37 FR-002: operator route denied (empty role set) until a
  // control-plane classification admits it; feature 78 guards stay attached.
  @Roles()
  @UseGuards(AuditDisclosureGuard)
  @AuditDisclosureRoute({ route: 'GET /platform/audit-logs', scope: 'platform' })
  async getAuditLogs(@Query() query: PlatformPaginationQueryDto) {
    return this.platformService.getAuditLogs(query.limit ?? 100);
  }

  @Get('audit-logs/security')
  @ApiOperation({ summary: 'Get security audit logs' })
  // Feature 37 FR-002: operator route denied (empty role set) until a
  // control-plane classification admits it; feature 78 guards stay attached.
  @Roles()
  @UseGuards(AuditDisclosureGuard)
  @AuditDisclosureRoute({ route: 'GET /platform/audit-logs/security', scope: 'platform' })
  async getSecurityAuditLogs(@Query() query: PlatformPaginationQueryDto) {
    return this.platformService.getSecurityAuditLogs(
      query.limit ?? 100,
      query.after,
    );
  }

  @Get('scheduled-jobs')
  @ApiOperation({ summary: 'List scheduled jobs' })
  @Roles(UserRole.PLATFORM_ADMIN)
  async getScheduledJobs() {
    return this.platformService.getScheduledJobs();
  }

  @Patch('scheduled-jobs/:id')
  @ApiOperation({ summary: 'Update a scheduled job' })
  @Roles(UserRole.PLATFORM_ADMIN)
  updateScheduledJob(
    @Req() req: Request,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: UpdateScheduledJobDto,
  ) {
    return this.platformService.updateScheduledJob(
      id,
      data as unknown as Record<string, unknown>,
      requireActorId(req.user?.sub),
    );
  }

  @Get('transfer-requests')
  @ApiOperation({ summary: 'List principal transfer requests' })
  @ApiOkResponse({ type: PlatformTransferRequestPageResponseDto })
  @Roles(UserRole.PLATFORM_ADMIN, UserRole.VENDOR)
  async getTransferRequests(@Query() query: TransferRequestsQueryDto) {
    return this.platformService.getTransferRequests(query);
  }

  @Post('transfer-requests/:id/review')
  @ApiOperation({ summary: 'Review a transfer request' })
  @Roles(UserRole.PLATFORM_ADMIN)
  @CrossTenantResourceTarget({ body: ['tenant_id'] })
  async reviewTransferRequest(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ReviewTransferRequestDto,
    @Req() req: Request,
  ) {
    const reviewerId = requireActorId(req.user?.sub);
    return this.platformService.reviewTransferRequest(
      id,
      dto.tenant_id,
      dto.action,
      reviewerId,
      dto.reason,
    );
  }
}
