import {
  Controller,
  Get,
  Post,
  Delete,
  Body,
  Param,
  Query,
  Req,
  UseGuards,
  ParseUUIDPipe,
  HttpCode,
  HttpStatus,
  ServiceUnavailableException,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiParam,
  ApiQuery,
} from '@nestjs/swagger';
import { Request } from 'express';
import { CommunicationsComposeService } from './communications-compose.service';
import { CommunicationsRecipientsService } from './communications-recipients.service';
import {
  CreateDraftDto,
  AddRecipientsDto,
  SendEmailDto,
} from './dto/communications.dto';
import { EmailService } from './email/email.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { AuditService } from '../audit/audit.service';
import {
  COMM_SENDER_ROLES,
  commTenantOrThrow,
  auditComm,
} from './comm-admin.access';

@ApiTags('Communication')
@ApiBearerAuth('supabase-jwt')
@Controller('communications')
@UseGuards(SupabaseGuard, RolesGuard)
export class CommunicationsController {
  constructor(
    private readonly compose: CommunicationsComposeService,
    private readonly recipients: CommunicationsRecipientsService,
    private readonly auditService: AuditService,
    private readonly email: EmailService,
  ) {}

  @Get()
  @Roles(...COMM_SENDER_ROLES)
  @ApiOperation({
    summary: 'List communications with sender + recipient counts',
  })
  @ApiQuery({ name: 'limit', required: false })
  list(@Req() req: Request, @Query('limit') limit?: string) {
    const n = limit ? parseInt(limit, 10) : 20;
    return this.compose.list(commTenantOrThrow(req), Number.isNaN(n) ? 20 : n);
  }

  @Post()
  @Roles(...COMM_SENDER_ROLES)
  @ApiOperation({ summary: 'Create a communication draft' })
  createDraft(@Body() dto: CreateDraftDto, @Req() req: Request) {
    const tenantId = commTenantOrThrow(req);
    auditComm(this.auditService, req, 'CREATE', 'Communication', 'draft');
    return this.compose.createDraft(tenantId, req.user?.sub ?? '', dto);
  }

  @Get('recipients/:type')
  @Roles(...COMM_SENDER_ROLES)
  @ApiOperation({
    summary: 'Recipient candidates (students | parents | staff)',
  })
  @ApiParam({ name: 'type', enum: ['students', 'parents', 'staff'] })
  candidates(@Param('type') type: string, @Req() req: Request) {
    return this.recipients.candidates(commTenantOrThrow(req), type);
  }

  @Post('recipients')
  @Roles(...COMM_SENDER_ROLES)
  @ApiOperation({ summary: 'Attach recipients to a communication' })
  attach(@Body() dto: AddRecipientsDto, @Req() req: Request) {
    const tenantId = commTenantOrThrow(req);
    auditComm(
      this.auditService,
      req,
      'UPDATE',
      'Communication',
      'recipients',
      dto.communicationId,
    );
    return this.recipients.attach(
      tenantId,
      dto.communicationId,
      dto.recipients,
    );
  }

  @Post(':id/send')
  @Roles(...COMM_SENDER_ROLES)
  @ApiOperation({ summary: 'Send a communication' })
  @ApiParam({ name: 'id', description: 'Communication UUID' })
  send(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    const tenantId = commTenantOrThrow(req);
    auditComm(this.auditService, req, 'UPDATE', 'Communication', 'send', id);
    return this.compose.send(tenantId, id);
  }

  @Delete(':id')
  @Roles(...COMM_SENDER_ROLES)
  @ApiOperation({ summary: 'Soft-delete a communication' })
  @ApiParam({ name: 'id', description: 'Communication UUID' })
  remove(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    const tenantId = commTenantOrThrow(req);
    auditComm(this.auditService, req, 'DELETE', 'Communication', 'delete', id);
    return this.compose.softDelete(tenantId, id);
  }

  // Server-side email relay (portal F-036). Tenant-scoped + role-gated to
  // sender staff. Relays via EmailService (fail-closed: 503 when RESEND_API_KEY
  // is missing, never a fabricated success).
  @Post('email')
  @HttpCode(HttpStatus.OK)
  @Roles(...COMM_SENDER_ROLES)
  @ApiOperation({ summary: 'Relay a transactional email server-side' })
  async sendEmail(@Body() dto: SendEmailDto, @Req() req: Request) {
    commTenantOrThrow(req); // auth/tenant guard; relay itself is tenant-agnostic
    auditComm(this.auditService, req, 'CREATE', 'Email', 'relay');
    const result = await this.email.sendEmail({
      to: dto.to,
      subject: dto.subject,
      html: dto.htmlContent,
      text: dto.textContent,
      cc: dto.cc,
      bcc: dto.bcc,
      replyTo: dto.replyTo,
    });
    if (!result.success) {
      throw new ServiceUnavailableException({
        code: result.error ?? 'EMAIL_NOT_CONFIGURED',
      });
    }
    return { success: true, messageId: result.messageId };
  }
}
