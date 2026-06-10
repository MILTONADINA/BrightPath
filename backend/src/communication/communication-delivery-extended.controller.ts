import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Query,
  Req,
  UseGuards,
  ParseUUIDPipe,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiParam,
  ApiQuery,
  ApiResponse,
} from '@nestjs/swagger';
import { Request } from 'express';
import { CommunicationDeliveryExtendedService } from './communication-delivery-extended.service';
import { UpdateNotificationStatusesDto } from './dto/comm-delivery-extended.dto';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { commTenantOrThrow, COMM_SENDER_ROLES } from './comm-admin.access';

@ApiTags('Communication')
@ApiBearerAuth('supabase-jwt')
@Controller('communication')
@UseGuards(SupabaseGuard, RolesGuard)
export class CommunicationDeliveryExtendedController {
  constructor(private readonly service: CommunicationDeliveryExtendedService) {}

  @Get('broadcasts/:id')
  @Roles(...COMM_SENDER_ROLES)
  @ApiOperation({ summary: 'Get a single broadcast log by ID' })
  @ApiParam({ name: 'id', format: 'uuid' })
  getBroadcast(@Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    return this.service.getBroadcast(commTenantOrThrow(req), id);
  }

  @Get('delivery/:messageId/recipients')
  @Roles(...COMM_SENDER_ROLES)
  @ApiOperation({ summary: 'List per-recipient delivery state for a message' })
  @ApiParam({ name: 'messageId', format: 'uuid' })
  @ApiQuery({ name: 'channel', required: false })
  listRecipients(
    @Param('messageId', ParseUUIDPipe) messageId: string,
    @Query('channel') channel: string | undefined,
    @Req() req: Request,
  ) {
    return this.service.listRecipients(
      commTenantOrThrow(req),
      messageId,
      channel,
    );
  }

  @Post('delivery/:notificationId/retry')
  @Roles(...COMM_SENDER_ROLES)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Retry a failed delivery (reset to pending)' })
  @ApiParam({ name: 'notificationId', format: 'uuid' })
  retry(
    @Param('notificationId', ParseUUIDPipe) notificationId: string,
    @Req() req: Request,
  ) {
    return this.service.retry(commTenantOrThrow(req), notificationId);
  }

  @Post('notifications/update-statuses')
  @Roles(...COMM_SENDER_ROLES)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Bulk-update notification delivery statuses' })
  @ApiResponse({ status: 200, description: 'Statuses updated' })
  updateStatuses(
    @Body() dto: UpdateNotificationStatusesDto,
    @Req() req: Request,
  ) {
    return this.service.updateStatuses(
      commTenantOrThrow(req),
      dto.ids,
      dto.statusData,
    );
  }
}
