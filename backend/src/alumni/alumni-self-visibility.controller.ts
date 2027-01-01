import { Controller, Get, Req, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { SkipRoles } from '../auth/skip-roles.decorator';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { subjectFromRequest as who } from './alumni-consent-context.helper';
import { AlumniSelfVisibilityService } from './alumni-self-visibility.service';
import { AlumniOwnVisibilityListDto } from './dto/alumni-self-visibility.dto';

/** Subject route (see AlumniSelfConsentController): closed in this build. */
@ApiTags('Alumni')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiNotFoundResponse({ description: 'No alumnus is bound to this login' })
@Controller('alumni/me')
@UseGuards(SupabaseGuard, RolesGuard)
@SkipRoles()
export class AlumniSelfVisibilityController {
  constructor(private readonly self: AlumniSelfVisibilityService) {}

  @Get('visibility')
  @ApiOperation({ summary: 'Read own field visibility grants' })
  @ApiOkResponse({ type: AlumniOwnVisibilityListDto })
  visibility(@Req() req: RoleScopedRequest) {
    return this.self.ownVisibility(...who(req));
  }
}
