import {
  Body,
  Controller,
  Get,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { AuthenticatedRequest } from '../../auth/authenticated-request.interface';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { requireActorId } from '../../common/require-actor-id';
import { requireTenantId } from '../../common/require-tenant-id';
import {
  CommOutboxEnqueueDto,
  CommOutboxEnqueueResponseDto,
  CommOutboxListQueryDto,
  CommOutboxListResponseDto,
} from '../dto/comm-outbox.dto';
import { CommOutboxService } from './comm-outbox.service';

/**
 * features/feature-09 FR-023 (BP-COMMS-PROVIDER-CHANNEL-001). The outbox accepts a
 * message and shows its per-recipient state. Authority is a communication capability
 * for the named school (FR-024); no grant source exists yet, so both routes refuse
 * with COMM_CAPABILITY_NOT_GRANTED until one does. The recipient list is never
 * caller-supplied: it is resolved from relationships established for the purpose.
 */
@ApiTags('Communication')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({
  description: 'COMM_CAPABILITY_NOT_GRANTED or a refusal code',
})
@Controller('communication/outbox')
@UseGuards(SupabaseGuard)
export class CommOutboxController {
  constructor(private readonly outbox: CommOutboxService) {}

  @Post()
  @ApiOperation({
    summary:
      'Accept an SMS into the durable outbox, reserving its segments against the tenant budget',
  })
  @ApiOkResponse({ type: CommOutboxEnqueueResponseDto })
  enqueue(
    @Body() dto: CommOutboxEnqueueDto,
    @Req() req: AuthenticatedRequest,
  ): Promise<CommOutboxEnqueueResponseDto> {
    return this.outbox.enqueue(
      requireTenantId(req.user?.tenant_id),
      requireActorId(req.user?.sub),
      dto,
    );
  }

  @Get()
  @ApiOperation({ summary: 'List the school outbox rows, newest first' })
  @ApiOkResponse({ type: CommOutboxListResponseDto })
  list(
    @Query() query: CommOutboxListQueryDto,
    @Req() req: AuthenticatedRequest,
  ): Promise<CommOutboxListResponseDto> {
    return this.outbox.list(
      requireTenantId(req.user?.tenant_id),
      requireActorId(req.user?.sub),
      query,
    );
  }
}
