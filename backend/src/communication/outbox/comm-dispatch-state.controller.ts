import { Controller, Get, Param, Query, Req, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { AuthenticatedRequest } from '../../auth/authenticated-request.interface';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { requireActorId } from '../../common/require-actor-id';
import { requireTenantId } from '../../common/require-tenant-id';
import { ProjectResponseOnto } from '../../common/validation/response-projection';
import {
  CommDispatchStateParamsDto,
  CommDispatchStateQueryDto,
  CommDispatchStateResponseDto,
} from '../dto/comm-outbox.dto';
import { CommDispatchStateService } from './comm-dispatch-state.service';

/**
 * features/feature-09 FR-013 / US-09.4. The truthful per-recipient, per-channel state
 * of one dispatch: accepted, delivered only from an authenticated delivery report,
 * read only from an acknowledgement, failed, suppressed or indeterminate. Gated by
 * communication.outbox.read for the school; deny by default (OWNER-GRANT-001).
 */
@ApiTags('Communication')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'COMM_CAPABILITY_NOT_GRANTED' })
@ApiNotFoundResponse({ description: 'COMM_DISPATCH_NOT_FOUND' })
@Controller('communication/dispatches')
@UseGuards(SupabaseGuard)
export class CommDispatchStateController {
  constructor(private readonly dispatches: CommDispatchStateService) {}

  @Get(':id')
  @ApiOperation({
    summary: 'Read the per-recipient and per-channel states of one dispatch',
  })
  @ApiOkResponse({ type: CommDispatchStateResponseDto })
  @ProjectResponseOnto(CommDispatchStateResponseDto)
  read(
    @Param() params: CommDispatchStateParamsDto,
    @Query() query: CommDispatchStateQueryDto,
    @Req() req: AuthenticatedRequest,
  ): Promise<CommDispatchStateResponseDto> {
    return this.dispatches.read(
      requireTenantId(req.user?.tenant_id),
      requireActorId(req.user?.sub),
      params.id,
      query,
    );
  }
}
