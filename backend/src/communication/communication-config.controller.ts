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
import { CommunicationTemplatesService } from './communication-templates.service';
import { CommunicationDeliveryService } from './communication-delivery.service';
import { CommunicationRolePermissionsService } from './communication-role-permissions.service';
import {
  CreateCommunicationTemplateDto,
  SetupDefaultTemplatesDto,
} from './dto/comm-templates.dto';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { AuditService } from '../audit/audit.service';
import {
  COMM_ADMIN_ROLES,
  COMM_SENDER_ROLES,
  commTenantOrThrow,
  auditComm,
} from './comm-admin.access';
import type { CommunicationScopedRequest } from './communication-actor-scope.helper';
import * as configActions from './communication-config-actions.helper';

type CommReq = CommunicationScopedRequest;

@ApiTags('Communication')
@ApiBearerAuth('supabase-jwt')
@Controller('communication')
@UseGuards(SupabaseGuard, RolesGuard)
export class CommunicationConfigController {
  constructor(
    private readonly templates: CommunicationTemplatesService,
    private readonly delivery: CommunicationDeliveryService,
    private readonly permissions: CommunicationRolePermissionsService,
    private readonly auditService: AuditService,
  ) {}

  @Post('templates/defaults')
  @Roles(...COMM_ADMIN_ROLES)
  @ApiOperation({
    summary: 'Seed default communication templates (idempotent)',
  })
  setupTemplates(@Body() dto: SetupDefaultTemplatesDto, @Req() req: CommReq) {
    commTenantOrThrow(req);
    auditComm(
      this.auditService,
      req,
      'CREATE',
      'CommunicationTemplate',
      'defaults',
    );
    return configActions.setupTemplates(this.templates, req, dto);
  }

  @Post('templates')
  @Roles(...COMM_ADMIN_ROLES)
  @ApiOperation({ summary: 'Create a single communication template' })
  async createTemplate(
    @Body() dto: CreateCommunicationTemplateDto,
    @Req() req: CommReq,
  ) {
    const created = await configActions.createTemplate(
      this.templates,
      req,
      dto,
    );
    auditComm(
      this.auditService,
      req,
      'CREATE',
      'CommunicationTemplate',
      dto.template_name,
      created.id,
    );
    return created;
  }

  @Get('allowed-recipients')
  @Roles(...COMM_SENDER_ROLES)
  @ApiOperation({
    summary: 'Role-permission records for the audience selector',
  })
  allowedRecipients(@Req() req: CommReq) {
    return this.permissions.list(commTenantOrThrow(req));
  }

  @Get('delivery/:messageId')
  @Roles(...COMM_SENDER_ROLES)
  @ApiOperation({ summary: 'Delivery status for a message' })
  @ApiParam({ name: 'messageId', description: 'Message (communication) UUID' })
  deliveryStatus(
    @Param('messageId', ParseUUIDPipe) messageId: string,
    @Req() req: CommReq,
  ) {
    return configActions.deliveryStatus(this.delivery, req, messageId);
  }
}
