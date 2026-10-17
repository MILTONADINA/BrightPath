import {
  Controller,
  Get,
  Param,
  Query,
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
import { CommunicationDeliveryExtendedService } from './communication-delivery-extended.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { commTenantOrThrow, COMM_SENDER_ROLES } from './comm-admin.access';
import {
  communicationActorFromRequest,
  type CommunicationScopedRequest,
} from './communication-actor-scope.helper';
import { DeliveryRecipientListQueryDto } from './dto/communication-list-query.dto';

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
  getBroadcast(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: CommunicationScopedRequest,
  ) {
    return this.service.getBroadcast(
      commTenantOrThrow(req),
      id,
      communicationActorFromRequest(req),
    );
  }

  @Get('delivery/:messageId/recipients')
  @Roles(...COMM_SENDER_ROLES)
  @ApiOperation({ summary: 'List per-recipient delivery state for a message' })
  @ApiParam({ name: 'messageId', format: 'uuid' })
  listRecipients(
    @Param('messageId', ParseUUIDPipe) messageId: string,
    @Query() query: DeliveryRecipientListQueryDto,
    @Req() req: CommunicationScopedRequest,
  ) {
    return this.service.listRecipients(
      commTenantOrThrow(req),
      messageId,
      communicationActorFromRequest(req),
      query.channel,
    );
  }
}
