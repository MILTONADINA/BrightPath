import {
  Body,
  Controller,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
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
import { ActingSchoolCapabilities } from '../auth/role-grants/acting-school-capability.helper';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { SupabaseGuard } from '../auth/supabase.guard';
import { requireActorId } from '../common/require-actor-id';
import { requireTenantId } from '../common/require-tenant-id';
import { commParticipantOf } from './comm-participant.helper';
import { ReplayedToParticipant } from './comm-participant-replay';
import {
  BlockUserDto,
  LiftUserBlockDto,
  UserBlockResponseDto,
} from './dto/user-block.dto';
import { UserBlockService } from './user-block.service';

/**
 * features/feature-09 FR-001 (BP-COMMS-BLOCK-001). Block and lift routes. FR-024.e:
 * authority is being able to message at the acting school plus the caller acting
 * on its own block; no role label grants it, and the blocker is always the
 * server-derived actor.
 */
@ApiTags('Communication')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({
  description: 'COMM_CAPABILITY_NOT_GRANTED or not the actor’s own record',
})
@Controller('communication/user-blocks')
@UseGuards(SupabaseGuard)
export class UserBlockController {
  constructor(
    private readonly blocks: UserBlockService,
    private readonly school: ActingSchoolCapabilities,
  ) {}

  @Post()
  @ReplayedToParticipant()
  @ApiOperation({ summary: 'Block one other user as the caller' })
  @ApiOkResponse({ type: UserBlockResponseDto })
  block(
    @Body() dto: BlockUserDto,
    @Req() req: AuthenticatedRequest,
  ): Promise<UserBlockResponseDto> {
    const tenantId = requireTenantId(req.user?.tenant_id);
    const actorId = requireActorId(req.user?.sub);
    return commParticipantOf(this.school, req).then((caller) =>
      this.blocks.block(tenantId, actorId, dto, caller),
    );
  }

  @Patch(':id')
  @ReplayedToParticipant()
  @ApiOperation({ summary: 'Lift one of the caller’s own blocks' })
  @ApiOkResponse({ type: UserBlockResponseDto })
  lift(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: LiftUserBlockDto,
    @Req() req: AuthenticatedRequest,
  ): Promise<UserBlockResponseDto> {
    const tenantId = requireTenantId(req.user?.tenant_id);
    const actorId = requireActorId(req.user?.sub);
    return commParticipantOf(this.school, req).then((caller) =>
      this.blocks.lift(tenantId, actorId, id, dto, caller),
    );
  }
}
