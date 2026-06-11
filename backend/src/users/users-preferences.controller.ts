import {
  Controller,
  Get,
  Post,
  Patch,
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
import { Roles, UserRole } from '../auth/roles.decorator';
import { CurrentUser } from '../auth/current-user.decorator';
import { UpdateAccessibilityPreferencesDto } from './dto/update-consents.dto';
import { UpdateLocalePreferenceDto } from './dto/update-locale-preference.dto';
import { UsersLocalePreferencesService } from './users-locale-preferences.service';

interface AuthenticatedUser {
  sub: string;
  tenant_id?: string;
}

const ALL_ROLES = [
  UserRole.ADMIN,
  UserRole.PRINCIPAL,
  UserRole.TEACHER,
  UserRole.PARENT,
  UserRole.STUDENT,
  UserRole.HOD,
  UserRole.NURSE,
  UserRole.COUNSELOR,
  UserRole.FINANCE,
  UserRole.EXAM_OFFICER,
  UserRole.OWNER,
];

@ApiTags('Users')
@ApiBearerAuth('supabase-jwt')
@Controller('users')
@UseGuards(SupabaseGuard, RolesGuard)
export class UsersPreferencesController {
  constructor(private readonly locale: UsersLocalePreferencesService) {}

  // ==================== Preferences Endpoints ====================
  // NOTE: These must come BEFORE :id routes to avoid route conflicts

  @Get('accessibility')
  @Roles(...ALL_ROLES)
  @ApiOperation({ summary: 'Get accessibility preferences' })
  @ApiResponse({
    status: 200,
    description: 'Accessibility preferences returned',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  getAccessibilityPreferences(@CurrentUser() _user: AuthenticatedUser) {
    return {
      high_contrast: false,
      reduce_motion: false,
      large_text: false,
      screen_reader_optimized: false,
    };
  }

  @Post('accessibility')
  @Roles(...ALL_ROLES)
  @ApiOperation({ summary: 'Update accessibility preferences' })
  @ApiResponse({
    status: 201,
    description: 'Accessibility preferences updated',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  updateAccessibilityPreferences(
    @CurrentUser() user: AuthenticatedUser,
    @Body() data: UpdateAccessibilityPreferencesDto,
  ) {
    return {
      high_contrast: data.high_contrast ?? false,
      reduce_motion: data.reduce_motion ?? false,
      large_text: data.large_text ?? false,
      screen_reader_optimized: data.screen_reader_optimized ?? false,
    };
  }

  @Get(':id/locale-preference')
  @Roles(...ALL_ROLES)
  @ApiOperation({ summary: 'Get locale preference for a user' })
  @ApiParam({ name: 'id', description: 'User UUID' })
  @ApiResponse({ status: 200, description: 'Locale preference returned' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  getLocalePreference(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.locale.get(user.sub, id);
  }

  @Patch(':id/locale-preference')
  @Roles(...ALL_ROLES)
  @ApiOperation({ summary: 'Update locale preference for a user' })
  @ApiParam({ name: 'id', description: 'User UUID' })
  @ApiResponse({ status: 200, description: 'Locale preference updated' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  updateLocalePreference(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateLocalePreferenceDto,
  ) {
    return this.locale.update(user.sub, id, dto);
  }
}
