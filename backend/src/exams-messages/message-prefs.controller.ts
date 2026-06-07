import { Controller, Get, Param, UseGuards } from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { SkipRoles } from '../auth/skip-roles.decorator';

/**
 * MessagePrefsController — messaging channel registry & per-user opt-ins.
 *
 * There is no `message_channels` or `message_opt_ins` table in the schema, so
 * these reads return well-formed empty lists. The portal's notification
 * preferences page degrades gracefully to an empty state (it already treats a
 * 404 as []), and the corresponding write (POST /messages/opt-ins/:userId)
 * lives in the existing communication module.
 */
@ApiTags('Message Preferences')
@ApiBearerAuth('supabase-jwt')
@Controller('messages')
@UseGuards(SupabaseGuard, RolesGuard)
@SkipRoles()
export class MessagePrefsController {
  @Get('channels')
  @ApiOperation({ summary: 'List messaging channels for the tenant' })
  @ApiResponse({ status: 200, description: 'Channels (empty until backed)' })
  listChannels(): unknown[] {
    return [];
  }

  @Get('opt-ins/:userId')
  @ApiOperation({ summary: 'List a user’s messaging channel opt-ins' })
  @ApiResponse({ status: 200, description: 'Opt-ins (empty until backed)' })
  listOptIns(@Param('userId') _userId: string): unknown[] {
    return [];
  }
}
