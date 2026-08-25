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
  ApiProperty,
  ApiPropertyOptional,
} from '@nestjs/swagger';
import { IsBoolean, IsEnum, IsOptional } from 'class-validator';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { SkipRoles } from '../auth/skip-roles.decorator';
import { CurrentUser } from '../auth/current-user.decorator';
import { MessageOptInsService, OptInChannel } from './message-opt-ins.service';
import { PrismaService } from '../prisma/prisma.service';
import {
  listConfiguredMessageChannels,
  MessageChannelView,
} from './message-channel-registry.helper';

class UpdateOptInDto {
  @ApiProperty({ enum: ['sms', 'whatsapp', 'push'] })
  @IsEnum(['sms', 'whatsapp', 'push'])
  channelType!: OptInChannel;

  @ApiPropertyOptional({ type: Boolean })
  @IsOptional()
  @IsBoolean()
  optedIn?: boolean;
}

/**
 * MessagePrefsController — messaging channel registry & per-user opt-ins.
 *
 * Opt-ins are backed by message_opt_ins; the registry projects safe metadata
 * from the canonical SMS, WhatsApp and email integration stores.
 */
@ApiTags('Message Preferences')
@ApiBearerAuth('supabase-jwt')
@Controller('messages')
@UseGuards(SupabaseGuard, RolesGuard)
@SkipRoles()
export class MessagePrefsController {
  constructor(
    private readonly optIns: MessageOptInsService,
    private readonly prisma: PrismaService,
  ) {}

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
  @ApiResponse({ status: 200, description: 'Configured channel metadata' })
  listChannels(
    @CurrentUser() user: { sub: string },
  ): Promise<MessageChannelView[]> {
    return listConfiguredMessageChannels(this.prisma, user.sub);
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
