import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  UseGuards,
  ParseUUIDPipe,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiParam,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { SkipRoles } from '../auth/skip-roles.decorator';
import { CurrentUser } from '../auth/current-user.decorator';
import { UsersNotificationPreferencesService } from './users-notification-preferences.service';
import { UpsertUserNotificationPreferencesDto } from './dto/user-notification-preferences.dto';

interface AuthenticatedUser {
  sub: string;
  tenant_id?: string;
}

/**
 * Self-service notification preference read + upserts used by the parent
 * dashboard and student portal:
 *   GET  /users/me/notification-preferences
 *   POST /users/notification-preferences
 *   POST /users/:userId/notification-preferences
 *
 * The GET self-read lets the portal profile pages pre-populate every control;
 * the POST forms update the CALLER's own preferences (JWT sub). The :userId
 * param is accepted for the portal's URL shape but never used as the write
 * target, so a user can only ever read/change their own settings.
 *
 * NOTE: routes are registered on a dedicated controller (not UsersController) so
 * the `notification-preferences` static segment is matched before any `:id`
 * catch-all on the /users prefix.
 */
@ApiTags('Users')
@ApiBearerAuth('supabase-jwt')
@Controller('users')
@UseGuards(SupabaseGuard, RolesGuard)
export class UsersNotificationPreferencesController {
  constructor(private readonly service: UsersNotificationPreferencesService) {}

  @Get('me/notification-preferences')
  @SkipRoles() // Any authenticated user may read their own preferences
  @ApiOperation({
    summary: 'Get the current user notification + consent preferences',
  })
  @ApiResponse({ status: 200, description: 'Preferences returned' })
  getMine(@CurrentUser() user: AuthenticatedUser) {
    return this.service.getForUser(user.sub, user.tenant_id);
  }

  @Post('notification-preferences')
  @SkipRoles() // Any authenticated user may update their own preferences
  @ApiOperation({ summary: 'Upsert the current user notification preferences' })
  @ApiResponse({ status: 201, description: 'Preferences saved' })
  upsertSelf(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpsertUserNotificationPreferencesDto,
  ) {
    return this.service.upsert(user.sub, dto, user.tenant_id);
  }

  @Post(':userId/notification-preferences')
  @SkipRoles() // :userId is cosmetic — the caller's own sub is always the target
  @ApiOperation({
    summary: 'Upsert notification preferences (self; :userId is cosmetic)',
  })
  @ApiParam({ name: 'userId', description: 'User UUID (must be the caller)' })
  @ApiResponse({ status: 201, description: 'Preferences saved' })
  upsertForUser(
    @CurrentUser() user: AuthenticatedUser,
    @Param('userId', ParseUUIDPipe) _userId: string,
    @Body() dto: UpsertUserNotificationPreferencesDto,
  ) {
    return this.service.upsert(user.sub, dto, user.tenant_id);
  }
}
