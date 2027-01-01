import {
  Body,
  Controller,
  HttpCode,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import {
  ApiAcceptedResponse,
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { AuthenticatedRequest } from '../../auth/authenticated-request.interface';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { requireActorId } from '../../common/require-actor-id';
import { requireTenantId } from '../../common/require-tenant-id';
import { ProjectedResponse } from '../../common/validation/response-projection';
import { DurableMutation } from '../../common/durable-process/durable-mutation.decorator';
import { ReleaseOperation } from '../../common/decorators/release-operation.decorator';
import {
  CommDispatchDto,
  CommDispatchResponseDto,
} from '../dto/comm-dispatch.dto';
import { CommDispatchAcceptService } from './comm-dispatch-accept.service';
import { CommDispatchCapabilityGuard } from './comm-dispatch-capability.guard';

/**
 * features/feature-09 FR-023 (BP-COMMS-PROVIDER-CHANNEL-001). POST
 * /communication/dispatches accepts a conversation dispatch and answers 202 with one
 * operation ref per recipient and channel. Nothing is sent in the request. Rate limit
 * 10 per minute (spec API Requirements, dispatch).
 */
@ApiTags('Communication')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({
  description: 'COMM_CAPABILITY_NOT_GRANTED or a refusal code',
})
@Controller('communication/dispatches')
@UseGuards(SupabaseGuard, CommDispatchCapabilityGuard)
export class CommDispatchAcceptController {
  constructor(private readonly dispatch: CommDispatchAcceptService) {}

  @Post()
  @HttpCode(202)
  @ReleaseOperation('communication.dispatch.accept')
  @DurableMutation('communication.dispatch.accept')
  @Throttle({ long: { ttl: 60000, limit: 10 } })
  @ProjectedResponse(CommDispatchResponseDto)
  @ApiOperation({
    summary:
      'Accept a conversation dispatch: commit the message, its audience and outbox rows before any send',
  })
  @ApiAcceptedResponse({ type: CommDispatchResponseDto })
  accept(
    @Body() dto: CommDispatchDto,
    @Req() req: AuthenticatedRequest,
  ): Promise<CommDispatchResponseDto> {
    return this.dispatch.accept(
      requireTenantId(req.user?.tenant_id),
      requireActorId(req.user?.sub),
      dto,
      req.user.sessionId ?? null,
    );
  }
}
