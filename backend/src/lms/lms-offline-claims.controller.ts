import { Controller, Get, Query, Req, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { RolesGuard } from '../auth/roles.guard';
import { SkipRoles } from '../auth/skip-roles.decorator';
import { SupabaseGuard } from '../auth/supabase.guard';
import { lmsOfflineActor } from './lms-offline-actor';
import { LmsOfflineClaimsService } from './lms-offline-claims.service';
import {
  LmsOfflineOperationId,
  LmsOfflineProfileGuard,
} from './lms-offline-profile.guard';
import {
  LmsOfflineClaimsDto,
  LmsOfflineSchoolQueryDto,
} from './dto/lms-offline-content.dto';

/** Read-only LMS capability claims with their evidence (FR-009). */
@ApiTags('LMS Offline')
@ApiBearerAuth('supabase-jwt')
@Controller('release')
@UseGuards(SupabaseGuard, LmsOfflineProfileGuard, RolesGuard)
export class LmsOfflineClaimsController {
  constructor(private readonly service: LmsOfflineClaimsService) {}

  @Get('lms-claims')
  @SkipRoles()
  @LmsOfflineOperationId('release.lms.claims.read')
  @ApiOperation({
    summary:
      'LMS capability claims; nothing verified without retained evidence',
  })
  @ApiOkResponse({ type: LmsOfflineClaimsDto })
  @ApiNotFoundResponse({ description: 'Operation disabled, or not authorized' })
  claims(
    @Query() query: LmsOfflineSchoolQueryDto,
    @Req() req: RoleScopedRequest,
  ): Promise<LmsOfflineClaimsDto> {
    return this.service.claims(lmsOfflineActor(req), query.organization_id);
  }
}
