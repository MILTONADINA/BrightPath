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
import { RoleScopedRequest, RolesGuard } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { SkipRoles } from '../auth/skip-roles.decorator';
import { requireActorId } from '../common/require-actor-id';
import { requireTenantId } from '../common/require-tenant-id';
import {
  BlockUserDto,
  LiftUserBlockDto,
  UserBlockResponseDto,
} from './dto/user-block.dto';
import { UserBlockService } from './user-block.service';

/**
 * features/feature-09 FR-001 (BP-COMMS-BLOCK-001). Block and lift routes. Authority
 * is the authenticated caller acting on its own block; there is no role matrix
 * here, and the blocker is always the server-derived actor.
 */
@ApiTags('Communication')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('communication/user-blocks')
@UseGuards(SupabaseGuard, RolesGuard)
export class UserBlockController {
  constructor(private readonly blocks: UserBlockService) {}

  @Post()
  @SkipRoles()
  @ApiOperation({ summary: 'Block one other user as the caller' })
  @ApiOkResponse({ type: UserBlockResponseDto })
  block(
    @Body() dto: BlockUserDto,
    @Req() req: RoleScopedRequest,
  ): Promise<UserBlockResponseDto> {
    return this.blocks.block(
      requireTenantId(req.user?.tenant_id),
      requireActorId(req.user?.sub),
      dto,
    );
  }

  @Patch(':id')
  @SkipRoles()
  @ApiOperation({ summary: 'Lift one of the caller’s own blocks' })
  @ApiOkResponse({ type: UserBlockResponseDto })
  lift(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: LiftUserBlockDto,
    @Req() req: RoleScopedRequest,
  ): Promise<UserBlockResponseDto> {
    return this.blocks.lift(
      requireTenantId(req.user?.tenant_id),
      requireActorId(req.user?.sub),
      id,
      dto,
    );
  }
}
