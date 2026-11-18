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
  @ApiOperation({
    summary:
      'Send a class message to the server-derived current guardian audience (idempotent by intent_id)',
  })
  @ApiBody({ type: RecordBoundariesMessageClassSendDto })
  @ApiResponse({ status: 202, type: RecordBoundariesMessageSnapshotDto })
  @ApiResponse({ status: 400, description: 'Unknown field (for example a recipient list) or invalid value' })
  @ApiResponse({ status: 404, description: 'RECORD_BOUNDARY.RECORD.NOT_FOUND (non-disclosing)' })
  @ApiResponse({ status: 409, description: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST' })
  @ApiResponse({
    status: 422,
    description:
      'MESSAGE.AUDIENCE.EMPTY, MESSAGE.AUDIENCE.SIZE_EXCEEDED or MESSAGE.ATTACHMENT.NOT_ACCEPTED',
  })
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
  @ApiOperation({
    summary: 'Send a direct in-app message within a current two-party school relationship',
  })
  @ApiBody({ type: RecordBoundariesMessageDirectSendDto })
  @ApiResponse({ status: 202, type: RecordBoundariesMessageSnapshotDto })
  @ApiResponse({ status: 404, description: 'RECORD_BOUNDARY.RECORD.NOT_FOUND (non-disclosing)' })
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
  @ApiOperation({ summary: 'Send a message to an explicitly managed group (refused: rules undefined)' })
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
