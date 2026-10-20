import { Controller, Get, Put, Body, Req, UseGuards } from '@nestjs/common';
import { Request } from 'express';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { SkipRoles } from '../auth/skip-roles.decorator';
import { SecurityPreferencesService } from './security-preferences.service';
import { UpdateUserSecurityPreferencesDto } from './dto/security-preferences.dto';
import { requireActorId } from '../common/require-actor-id';

const sub = (req: Request) =>
  requireActorId((req.user as { sub?: string })?.sub);

/**
 * SecurityPreferencesController — self-service, per-user security & privacy
 * preferences for the portal Settings > Security page. Every caller reads and
 * writes only their OWN row (@SkipRoles = auth-only); user_id is derived from
 * the JWT (req.user.sub), never from the client.
 */
@ApiTags('Security')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('security')
@UseGuards(SupabaseGuard, RolesGuard)
export class SecurityPreferencesController {
  constructor(private readonly prefs: SecurityPreferencesService) {}

  @Get('user-preferences')
  @SkipRoles()
  @ApiOperation({ summary: "Get the caller's own security preferences" })
  getPreferences(@Req() req: Request) {
    return this.prefs.getPreferences(sub(req));
  }

  @Put('user-preferences')
  @SkipRoles()
  @ApiOperation({ summary: "Update the caller's own security preferences" })
  updatePreferences(
    @Req() req: Request,
    @Body() dto: UpdateUserSecurityPreferencesDto,
  ) {
    return this.prefs.updatePreferences(sub(req), { ...dto });
  }
}
