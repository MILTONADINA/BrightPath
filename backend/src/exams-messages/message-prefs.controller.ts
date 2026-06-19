import {
  Body,
  Controller,
  ForbiddenException,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  UseGuards,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiParam,
} from '@nestjs/swagger';
import { IsBoolean, IsEnum, IsOptional } from 'class-validator';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { SkipRoles } from '../auth/skip-roles.decorator';
import { CurrentUser } from '../auth/current-user.decorator';
import { MessageOptInsService, OptInChannel } from './message-opt-ins.service';

class UpdateOptInDto {
  @IsEnum(['sms', 'whatsapp', 'push'])
  channelType!: OptInChannel;

  @IsOptional()
  @IsBoolean()
  optedIn?: boolean;
}

/**
 * MessagePrefsController — messaging channel registry & per-user opt-ins.
 *
 * Opt-ins are now backed by the message_opt_ins table; the channel registry
 * still returns an empty list (no message_channels table). Reads/writes are
 * tenant-scoped via the caller's JWT.
 */
@ApiTags('Message Preferences')
@ApiBearerAuth('supabase-jwt')
@Controller('messages')
@UseGuards(SupabaseGuard, RolesGuard)
@SkipRoles()
export class MessagePrefsController {
  constructor(private readonly optIns: MessageOptInsService) {}

  /**
   * Messaging consent is self-service: a user may only read/write their own
   * opt-ins. Reject any attempt to act on a peer's :userId (IDOR guard).
   */
  private assertSelf(pathUserId: string, callerId: string): void {
    if (pathUserId !== callerId) {
      throw new ForbiddenException('Cannot access another user’s opt-ins');
    }
  }

  @Get('channels')
  @ApiOperation({ summary: 'List messaging channels for the tenant' })
  @ApiResponse({ status: 200, description: 'Channels (empty until backed)' })
  listChannels(): unknown[] {
    return [];
  }

  @Get('opt-ins/:userId')
  @ApiOperation({ summary: 'List a user’s messaging channel opt-ins' })
  @ApiResponse({ status: 200, description: 'Opt-ins for the user' })
  listOptIns(
    @Param('userId', ParseUUIDPipe) userId: string,
    @CurrentUser() user: { sub: string },
  ) {
    this.assertSelf(userId, user.sub);
    return this.optIns.list(user.sub, userId);
  }

  @Post('opt-ins/:userId')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Upsert a user’s messaging channel consent' })
  @ApiParam({ name: 'userId', format: 'uuid' })
  upsertOptIn(
    @Param('userId', ParseUUIDPipe) userId: string,
    @Body() dto: UpdateOptInDto,
    @CurrentUser() user: { sub: string },
  ) {
    this.assertSelf(userId, user.sub);
    return this.optIns.upsert(
      user.sub,
      userId,
      dto.channelType,
      dto.optedIn ?? true,
    );
  }
}
