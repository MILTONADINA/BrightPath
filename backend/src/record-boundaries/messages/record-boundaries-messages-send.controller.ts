import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiBody,
  ApiForbiddenResponse,
  ApiHeader,
  ApiOperation,
  ApiResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { AuthenticatedRequest } from '../../auth/authenticated-request.interface';
import { Roles } from '../../auth/roles.decorator';
import { RolesGuard } from '../../auth/roles.guard';
import { SupabaseGuard } from '../../auth/supabase.guard';
import {
  RECORD_BOUNDARY_OPERATIONS,
  recordBoundaryRoles,
} from '../../common/capabilities/record-boundaries.capabilities';
import { requestActorId, requestTenantId } from '../../common/request-identity';
import { RecordBoundariesMessageSnapshotDto } from './dto/record-boundaries-messages-response.dto';
import {
  RecordBoundariesMessageClassSendDto,
  RecordBoundariesMessageDirectSendDto,
  RecordBoundariesMessageGroupSendDto,
} from './dto/record-boundaries-messages-send.dto';
import { RecordBoundariesMessageClassService } from './record-boundaries-message-class.service';
import { RecordBoundariesMessageDirectService } from './record-boundaries-message-direct.service';
import { RecordBoundariesMessageGroupService } from './record-boundaries-message-group.service';
import * as MessagesSendSwagger from './record-boundaries-messages-send.controller.swagger';

const OPS = RECORD_BOUNDARY_OPERATIONS;
const IDEMPOTENCY_HEADER = {
  name: 'Idempotency-Key',
  required: false,
  description: 'Bound to the body intent_id; a retry reuses both',
};

/**
 * Message audience boundary sends (FR-025..FR-029, US-31.6). Every route is
 * deny-by-default: the grants are empty until OWNER-GRANT-001 and the release
 * profile does not admit messaging, so each answers 403 today.
 */
@ApiTags('Record boundaries: messages')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({
  description:
    'MESSAGE.AUDIENCE.NOT_APPROVED, MESSAGE.AUDIENCE.SENDER_NOT_AUTHORIZED, MESSAGE.BLOCKING.RULES_UNDEFINED or MESSAGE.GROUP.RULES_UNDEFINED',
})
@ApiHeader(IDEMPOTENCY_HEADER)
@Controller('messages')
@UseGuards(SupabaseGuard, RolesGuard)
export class RecordBoundariesMessagesSendController {
  constructor(
    private readonly classes: RecordBoundariesMessageClassService,
    private readonly direct: RecordBoundariesMessageDirectService,
    private readonly groups: RecordBoundariesMessageGroupService,
  ) {}

  @Post('class')
  @HttpCode(HttpStatus.ACCEPTED)
  @Roles(...recordBoundaryRoles(OPS.MESSAGE_CLASS_SEND))
  @ApiOperation(MessagesSendSwagger.SEND_CLASS_OPERATION)
  @ApiBody({ type: RecordBoundariesMessageClassSendDto })
  @ApiResponse({ status: 202, type: RecordBoundariesMessageSnapshotDto })
  @ApiResponse(MessagesSendSwagger.SEND_CLASS_BAD_REQUEST)
  @ApiResponse(MessagesSendSwagger.SEND_CLASS_NOT_FOUND)
  @ApiResponse(MessagesSendSwagger.SEND_CLASS_CONFLICT)
  @ApiResponse(MessagesSendSwagger.SEND_CLASS_UNPROCESSABLE)
  sendClass(
    @Req() req: AuthenticatedRequest,
    @Body() dto: RecordBoundariesMessageClassSendDto,
  ): Promise<RecordBoundariesMessageSnapshotDto> {
    return this.classes.send(
      requestActorId(req),
      requestTenantId(req),
      req.authorizedRoles ?? [],
      dto,
    );
  }

  @Post('direct')
  @HttpCode(HttpStatus.ACCEPTED)
  @Roles(...recordBoundaryRoles(OPS.MESSAGE_DIRECT_SEND))
  @ApiOperation(MessagesSendSwagger.SEND_DIRECT_OPERATION)
  @ApiBody({ type: RecordBoundariesMessageDirectSendDto })
  @ApiResponse({ status: 202, type: RecordBoundariesMessageSnapshotDto })
  @ApiResponse(MessagesSendSwagger.SEND_DIRECT_NOT_FOUND)
  @ApiResponse({ status: 422, description: 'MESSAGE.ATTACHMENT.NOT_ACCEPTED' })
  sendDirect(
    @Req() req: AuthenticatedRequest,
    @Body() dto: RecordBoundariesMessageDirectSendDto,
  ): Promise<RecordBoundariesMessageSnapshotDto> {
    return this.direct.send(
      requestActorId(req),
      requestTenantId(req),
      req.authorizedRoles ?? [],
      dto,
    );
  }

  @Post('group')
  @HttpCode(HttpStatus.ACCEPTED)
  @Roles(...recordBoundaryRoles(OPS.MESSAGE_GROUP_SEND))
  @ApiOperation(MessagesSendSwagger.SEND_GROUP_OPERATION)
  @ApiBody({ type: RecordBoundariesMessageGroupSendDto })
  @ApiResponse({ status: 202, type: RecordBoundariesMessageSnapshotDto })
  sendGroup(
    @Req() req: AuthenticatedRequest,
    @Body() dto: RecordBoundariesMessageGroupSendDto,
  ): Promise<RecordBoundariesMessageSnapshotDto> {
    return this.groups.send(
      requestActorId(req),
      requestTenantId(req),
      req.authorizedRoles ?? [],
      dto,
    );
  }
}
