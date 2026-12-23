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
import * as tenantDtos from './dto/update-tenant.dto';
import { PlatformPaginationQueryDto } from './dto/platform-tenants-query.dto';
import { TransferRequestsQueryDto } from './dto/transfer-requests-query.dto';
import { SupportTicketsQueryDto } from './dto/support-tickets-query.dto';
import { requireActorId } from '../common/require-actor-id';
import { CrossTenantResourceTarget } from '../auth/cross-tenant-resource-target.decorator';
import {
  AuditDisclosureGuard,
  AuditDisclosureRoute,
} from '../audit/audit-disclosure.guard';
import * as doc from './platform-admin.controller.swagger';
import * as routes from './platform-admin.controller.routes';

@ApiTags('Platform Admin')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse(doc.CLASS_UNAUTHORIZED)
@ApiForbiddenResponse(doc.CLASS_FORBIDDEN)
@Controller('platform')
@UseGuards(SupabaseGuard, RolesGuard)
export class PlatformAdminController {
  constructor(private readonly platformService: PlatformService) {}

  @Get('support-tickets')
  @ApiOperation(doc.GET_SUPPORT_TICKETS_OPERATION)
  @Roles()
  async getSupportTickets(@Query() query: SupportTicketsQueryDto) {
    return this.platformService.getSupportTickets(query);
  }

  @Patch('support-tickets/:id')
  @ApiOperation(doc.UPDATE_SUPPORT_TICKET_OPERATION)
  @Roles()
  updateSupportTicket(
    @Req() req: Request,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: tenantDtos.UpdateSupportTicketDto,
  ) {
    return this.platformService.updateSupportTicket(
      id,
      data as unknown as Record<string, unknown>,
      requireActorId(req.user?.sub),
    );
  }

  @Get('audit-logs')
  @ApiOperation(doc.GET_AUDIT_LOGS_OPERATION)
  // Feature 37 FR-002: operator route denied (empty role set) until a
  // control-plane classification admits it; feature 78 guards stay attached.
  @Roles()
  @UseGuards(AuditDisclosureGuard)
  @AuditDisclosureRoute({
    route: 'GET /platform/audit-logs',
    scope: 'platform',
  })
  async getAuditLogs(@Query() query: PlatformPaginationQueryDto) {
    return this.platformService.getAuditLogs(query.limit ?? 100);
  }

  @Get('audit-logs/security')
  @ApiOperation(doc.GET_SECURITY_AUDIT_LOGS_OPERATION)
  // Feature 37 FR-002: operator route denied (empty role set) until a
  // control-plane classification admits it; feature 78 guards stay attached.
  @Roles()
  @UseGuards(AuditDisclosureGuard)
  @AuditDisclosureRoute({
    route: 'GET /platform/audit-logs/security',
    scope: 'platform',
  })
  async getSecurityAuditLogs(@Query() query: PlatformPaginationQueryDto) {
    return this.platformService.getSecurityAuditLogs(
      query.limit ?? 100,
      query.after,
    );
  }

  @Get('scheduled-jobs')
  @ApiOperation(doc.GET_SCHEDULED_JOBS_OPERATION)
  @Roles(UserRole.PLATFORM_ADMIN)
  async getScheduledJobs() {
    return this.platformService.getScheduledJobs();
  }

  @Patch('scheduled-jobs/:id')
  @ApiOperation(doc.UPDATE_SCHEDULED_JOB_OPERATION)
  @Roles(UserRole.PLATFORM_ADMIN)
  updateScheduledJob(
    @Req() req: Request,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: tenantDtos.UpdateScheduledJobDto,
  ) {
    return this.platformService.updateScheduledJob(
      id,
      data as unknown as Record<string, unknown>,
      requireActorId(req.user?.sub),
    );
  }

  @Get('transfer-requests')
  @ApiOperation(doc.GET_TRANSFER_REQUESTS_OPERATION)
  @ApiOkResponse(doc.GET_TRANSFER_REQUESTS_OK)
  // INV-AUTHZ-353: other schools' names and e-mail addresses; never a vendor.
  @Roles(UserRole.PLATFORM_ADMIN)
  async getTransferRequests(@Query() query: TransferRequestsQueryDto) {
    return this.platformService.getTransferRequests(query);
  }

  @Post('transfer-requests/:id/review')
  @ApiOperation(doc.REVIEW_TRANSFER_REQUEST_OPERATION)
  @Roles(UserRole.PLATFORM_ADMIN)
  @CrossTenantResourceTarget({ body: ['tenant_id'] })
  async reviewTransferRequest(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ReviewTransferRequestDto,
    @Req() req: Request,
  ) {
    return routes.reviewTransferRequest(this.platformService, id, dto, req);
  }
}
