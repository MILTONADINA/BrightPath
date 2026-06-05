import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Req,
  UseGuards,
  ParseUUIDPipe,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiParam,
} from '@nestjs/swagger';
import { Request } from 'express';
import { CommunicationApprovalsService } from './communication-approvals.service';
import { ReviewApprovalDto } from './dto/comm-approval.dto';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { AuditService } from '../audit/audit.service';
import {
  COMM_ADMIN_ROLES,
  commTenantOrThrow,
  auditComm,
} from './comm-admin.access';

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
  list(@Req() req: Request) {
    const tenantId = commTenantOrThrow(req);
    auditComm(this.auditService, req, 'READ', 'MessageApproval', 'list');
    return this.service.list(tenantId);
  }

  @Post(':id/review')
  @Roles(...COMM_ADMIN_ROLES)
  @ApiOperation({ summary: 'Approve or reject a message' })
  @ApiParam({ name: 'id', description: 'Approval UUID' })
  review(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ReviewApprovalDto,
    @Req() req: Request,
  ) {
    const tenantId = commTenantOrThrow(req);
    const reviewerId = req.user?.sub ?? '';
    auditComm(
      this.auditService,
      req,
      'UPDATE',
      'MessageApproval',
      dto.status,
      id,
    );
    return this.service.review(tenantId, id, reviewerId, dto);
  }
}
