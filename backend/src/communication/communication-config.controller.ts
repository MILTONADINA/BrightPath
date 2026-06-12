import {
  Controller,
  Get,
  Post,
  Patch,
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
  ApiQuery,
} from '@nestjs/swagger';
import { Request } from 'express';
import { CommunicationTemplatesService } from './communication-templates.service';
import { CommunicationDeliveryService } from './communication-delivery.service';
import { CommunicationRolePermissionsService } from './communication-role-permissions.service';
import {
  CreateCommunicationTemplateDto,
  SetupDefaultTemplatesDto,
} from './dto/comm-templates.dto';
import { TrackDeliveryDto, UpdateBroadcastDto } from './dto/comm-delivery.dto';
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
  setupTemplates(@Body() dto: SetupDefaultTemplatesDto, @Req() req: Request) {
    const tenantId = commTenantOrThrow(req);
    auditComm(
      this.auditService,
      req,
      'CREATE',
      'CommunicationTemplate',
      'defaults',
    );
    return this.templates.setupDefaults(tenantId, req.user?.sub ?? '', dto);
  }

  @Post('templates')
  @Roles(...COMM_ADMIN_ROLES)
  @ApiOperation({ summary: 'Create a single communication template' })
  async createTemplate(
    @Body() dto: CreateCommunicationTemplateDto,
    @Req() req: Request,
  ) {
    const tenantId = commTenantOrThrow(req);
    const created = await this.templates.create(
      tenantId,
      req.user?.sub ?? '',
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
  @ApiQuery({ name: 'userId', required: false })
  allowedRecipients(@Req() req: Request) {
    return this.permissions.list(commTenantOrThrow(req));
  }

  @Get('delivery/:messageId')
  @Roles(...COMM_SENDER_ROLES)
  @ApiOperation({ summary: 'Delivery status for a message' })
  @ApiParam({ name: 'messageId', description: 'Message (communication) UUID' })
  deliveryStatus(
    @Param('messageId', ParseUUIDPipe) messageId: string,
    @Req() req: Request,
  ) {
    return this.delivery.getDeliveryStatus(commTenantOrThrow(req), messageId);
  }

  @Post('delivery/track')
  @Roles(...COMM_SENDER_ROLES)
  @ApiOperation({ summary: 'Record a delivery status update' })
  track(@Body() dto: TrackDeliveryDto, @Req() req: Request) {
    return this.delivery.track(commTenantOrThrow(req), dto);
  }

  @Patch('broadcasts/:id')
  @Roles(...COMM_ADMIN_ROLES)
  @ApiOperation({ summary: 'Update broadcast delivery counters' })
  @ApiParam({ name: 'id', description: 'Broadcast UUID' })
  updateBroadcast(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateBroadcastDto,
    @Req() req: Request,
  ) {
    const tenantId = commTenantOrThrow(req);
    auditComm(this.auditService, req, 'UPDATE', 'Broadcast', 'counters', id);
    return this.delivery.patchBroadcast(tenantId, id, dto);
  }
}
