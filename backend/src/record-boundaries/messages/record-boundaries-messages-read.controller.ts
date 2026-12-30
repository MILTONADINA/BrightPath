import {
  Controller,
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
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { AuthenticatedRequest } from '../../auth/authenticated-request.interface';
import { Roles } from '../../auth/roles.decorator';
import { RolesGuard } from '../../auth/roles.guard';
import { SkipRoles } from '../../auth/skip-roles.decorator';
import { SupabaseGuard } from '../../auth/supabase.guard';
import {
  RECORD_BOUNDARY_OPERATIONS,
  recordBoundaryRoles,
} from '../../common/capabilities/record-boundaries.capabilities';
import { requestActorId, requestTenantId } from '../../common/request-identity';
import { RecordBoundariesMessagePageQueryDto } from './dto/record-boundaries-messages-query.dto';
import {
  RecordBoundariesMessageInboxItemDto,
  RecordBoundariesMessageInboxPageDto,
  RecordBoundariesMessageOperationPageDto,
} from './dto/record-boundaries-messages-response.dto';
import { RecordBoundariesMessageReadService } from './record-boundaries-message-read.service';

/**
 * Reads of the message audience boundary. The sender's outcome page needs the
 * class send grant; the inbox and read mark are self-scoped to the caller and
 * revalidate current relationship authority on every call (FR-026, FR-028,
 * FR-029). No response carries a count of hidden items.
 */
@ApiTags('Record boundaries: messages')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'MESSAGE.AUDIENCE.NOT_APPROVED' })
@Controller('messages')
@UseGuards(SupabaseGuard, RolesGuard)
export class RecordBoundariesMessagesReadController {
  constructor(private readonly reads: RecordBoundariesMessageReadService) {}

  @Get('audience-operations/:id')
  @Roles(...recordBoundaryRoles(RECORD_BOUNDARY_OPERATIONS.MESSAGE_CLASS_SEND))
  @ApiOperation({
    summary:
      'Sender view of one accepted message: estimates, exclusions and per-recipient outcomes (keyset page, max 100)',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, type: RecordBoundariesMessageOperationPageDto })
  @ApiResponse({
    status: 404,
    description: 'RECORD_BOUNDARY.RECORD.NOT_FOUND (non-disclosing)',
  })
  operation(
    @Req() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: RecordBoundariesMessagePageQueryDto,
  ): Promise<RecordBoundariesMessageOperationPageDto> {
    return this.reads.operationPage(
      requestActorId(req),
      requestTenantId(req),
      req.authorizedRoles ?? [],
      id,
      query,
    );
  }

  @Get('audience-inbox')
  @SkipRoles()
  @ApiOperation({
    summary:
      "The caller's dispatched audience messages they are still entitled to (keyset page, max 100)",
  })
  @ApiResponse({ status: 200, type: RecordBoundariesMessageInboxPageDto })
  inbox(
    @Req() req: AuthenticatedRequest,
    @Query() query: RecordBoundariesMessagePageQueryDto,
  ): Promise<RecordBoundariesMessageInboxPageDto> {
    return this.reads.inbox(requestActorId(req), requestTenantId(req), query);
  }

  @Post('audience-inbox/:id/read')
  @SkipRoles()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Record an authenticated read of one inbox item (idempotent)',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, type: RecordBoundariesMessageInboxItemDto })
  @ApiResponse({
    status: 404,
    description: 'RECORD_BOUNDARY.RECORD.NOT_FOUND (non-disclosing)',
  })
  markRead(
    @Req() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ): Promise<RecordBoundariesMessageInboxItemDto> {
    return this.reads.markRead(requestActorId(req), requestTenantId(req), id);
  }
}
