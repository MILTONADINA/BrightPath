import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Req,
  UseGuards,
  ParseUUIDPipe,
  Query,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiParam,
} from '@nestjs/swagger';
import { Request } from 'express';
import { CommunicationApprovalsService } from './communication-approvals.service';
import { ReviewApprovalDto, CreateApprovalDto } from './dto/comm-approval.dto';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { AuditService } from '../audit/audit.service';
import {
  COMM_ADMIN_ROLES,
  COMM_SENDER_ROLES,
  commTenantOrThrow,
  auditComm,
} from './comm-admin.access';
import { ApprovalListQueryDto } from './dto/communication-list-query.dto';
import { approvalAuthorityFromRequest } from './communication-approval-scope.helper';
import {
  CommCapabilityRouteGuard,
  RequireCommCapability,
} from './comm-send-permission.guard';

type CommunicationApprovalRequest = Request & RoleScopedRequest;

@ApiTags('Communication')
@ApiBearerAuth('supabase-jwt')
@Controller('communication/approvals')
@UseGuards(SupabaseGuard, RolesGuard)
export class CommunicationApprovalsController {
  constructor(
    private readonly service: CommunicationApprovalsService,
    private readonly auditService: AuditService,
  ) {}

  @Get()
  @Roles(...COMM_ADMIN_ROLES)
  @ApiOperation({ summary: 'List message approvals (with preview + counts)' })
  list(
    @Req() req: CommunicationApprovalRequest,
    @Query() query: ApprovalListQueryDto,
  ) {
    const tenantId = commTenantOrThrow(req);
    const authority = approvalAuthorityFromRequest(req);
    auditComm(this.auditService, req, 'READ', 'MessageApproval', 'list');
    return this.service.list(tenantId, authority.organizationScope, query);
  }

  @Post()
  @Roles(...COMM_SENDER_ROLES)
  // FR-024: a send step needs a capability, never a role label alone.
  @UseGuards(CommCapabilityRouteGuard)
  @RequireCommCapability('communication.message.send')
  @ApiOperation({ summary: 'Request approval for a message' })
  create(
    @Body() dto: CreateApprovalDto,
    @Req() req: CommunicationApprovalRequest,
  ) {
    const tenantId = commTenantOrThrow(req);
    const authority = approvalAuthorityFromRequest(req);
    auditComm(this.auditService, req, 'CREATE', 'MessageApproval', 'request');
    return this.service.create(tenantId, authority, dto);
  }

  @Post(':id/review')
  @Roles(...COMM_ADMIN_ROLES)
  // FR-024: a review releases a dispatch.
  @UseGuards(CommCapabilityRouteGuard)
  @RequireCommCapability('communication.broadcast.send')
  @ApiOperation({ summary: 'Approve or reject a message' })
  @ApiParam({ name: 'id', description: 'Approval UUID' })
  review(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ReviewApprovalDto,
    @Req() req: CommunicationApprovalRequest,
  ) {
    const tenantId = commTenantOrThrow(req);
    const authority = approvalAuthorityFromRequest(req);
    auditComm(
      this.auditService,
      req,
      'UPDATE',
      'MessageApproval',
      dto.status,
      id,
    );
    return this.service.review(tenantId, id, authority, dto);
  }
}
