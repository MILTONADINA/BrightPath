import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiParam,
  ApiQuery,
} from '@nestjs/swagger';
import { CommunicationsComposeService } from './communications-compose.service';
import { CommunicationsRecipientsService } from './communications-recipients.service';
import {
  CreateDraftDto,
  AddRecipientsDto,
  SendEmailDto,
} from './dto/communications.dto';
import { EmailService } from './email/email.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { AuditService } from '../audit/audit.service';
import {
  COMM_SENDER_ROLES,
  commTenantOrThrow,
  auditComm,
} from './comm-admin.access';
import {
  CommSendPermission,
  CommSendPermissionGuard,
} from './comm-send-permission.guard';
import * as actions from './communications-controller.helper';

type CommReq = Parameters<typeof actions.actorFor>[0];

@ApiTags('Communication')
@ApiBearerAuth('supabase-jwt')
@Controller('communications')
@UseGuards(SupabaseGuard, RolesGuard)
export class CommunicationsController {
  constructor(
    private readonly compose: CommunicationsComposeService,
    private readonly recipients: CommunicationsRecipientsService,
    private readonly audit: AuditService,
    private readonly email: EmailService,
  ) {}

  @Get()
  @Roles(...COMM_SENDER_ROLES)
  @ApiOperation({
    summary: 'List communications with sender + recipient counts',
  })
  @ApiQuery({ name: 'limit', required: false })
  list(@Req() req: CommReq, @Query('limit') limit?: string) {
    const n = limit ? parseInt(limit, 10) : 20;
    const take = Number.isNaN(n) ? 20 : n;
    const actor = actions.actorFor(req);
    return this.compose.list(commTenantOrThrow(req), actor, take);
  }

  @Post()
  @Roles(...COMM_SENDER_ROLES)
  @ApiOperation({ summary: 'Create a communication draft' })
  createDraft(@Body() dto: CreateDraftDto, @Req() req: CommReq) {
    const tenantId = commTenantOrThrow(req);
    const senderId = actions.actorFor(req).userId;
    auditComm(this.audit, req, 'CREATE', 'Communication', 'draft');
    return this.compose.createDraft(tenantId, senderId, dto);
  }

  @Get('recipients/:type')
  @Roles(...COMM_SENDER_ROLES)
  @ApiOperation({
    summary: 'Recipient candidates (students | parents | staff)',
  })
  @ApiParam({ name: 'type', enum: ['students', 'parents', 'staff'] })
  @ApiQuery({ name: 'organizationId', required: false, format: 'uuid' })
  candidates(
    @Param('type') type: string,
    @Req() req: RoleScopedRequest,
    @Query('organizationId', new ParseUUIDPipe({ optional: true }))
    organizationId?: string,
  ) {
    return this.recipients.candidates(
      commTenantOrThrow(req),
      type,
      organizationId,
      req.organizationScope,
    );
  }

  @Post('recipients')
  @Roles(...COMM_SENDER_ROLES)
  @ApiOperation({ summary: 'Attach recipients to a communication' })
  attach(@Body() dto: AddRecipientsDto, @Req() req: CommReq) {
    return actions.attachCommunicationRecipients(
      this.recipients,
      this.audit,
      req,
      dto,
    );
  }

  @Post(':id/send')
  @UseGuards(CommSendPermissionGuard)
  @CommSendPermission({ kind: 'send', communicationIdParam: 'id' })
  @Roles(...COMM_SENDER_ROLES)
  @ApiOperation({ summary: 'Send a communication' })
  @ApiParam({ name: 'id', description: 'Communication UUID' })
  send(@Param('id', ParseUUIDPipe) id: string, @Req() req: CommReq) {
    const tenantId = commTenantOrThrow(req);
    auditComm(this.audit, req, 'UPDATE', 'Communication', 'send', id);
    return this.compose.send(tenantId, id, actions.actorFor(req));
  }

  @Delete(':id')
  @Roles(...COMM_SENDER_ROLES)
  @ApiOperation({ summary: 'Soft-delete a communication' })
  @ApiParam({ name: 'id', description: 'Communication UUID' })
  remove(@Param('id', ParseUUIDPipe) id: string, @Req() req: CommReq) {
    const tenantId = commTenantOrThrow(req);
    auditComm(this.audit, req, 'DELETE', 'Communication', 'delete', id);
    return this.compose.softDelete(tenantId, id, actions.actorFor(req));
  }

  @Post('email')
  @UseGuards(CommSendPermissionGuard)
  @CommSendPermission({ kind: 'send', channel: 'email' })
  @HttpCode(HttpStatus.OK)
  @Roles(...COMM_SENDER_ROLES)
  @ApiOperation({ summary: 'Relay a transactional email server-side' })
  sendEmail(@Body() dto: SendEmailDto, @Req() req: CommReq) {
    return actions.sendEmail(this.recipients, this.email, this.audit, req, dto);
  }
}
