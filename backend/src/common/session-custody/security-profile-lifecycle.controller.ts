import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Request,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import type { Request as ExpressRequest } from 'express';
import { RequireMfaProof } from '../../auth/mfa-proof.decorator';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { PlatformOperatorIdentityGuard } from '../../release-authority/platform-operator-identity.guard';
import { ProjectResponseOnto } from '../validation/response-projection';
import {
  SecurityProfileDraftDto,
  SecurityProfileDraftPage,
  SecurityProfileDraftView,
  SecurityProfileInForceView,
  SecurityProfilePublicationDto,
  SecurityProfilePublicationView,
  SecurityProfileQueryDto,
  SecurityProfileVersionPage,
} from './security-profile-lifecycle.dto';
import { SecurityProfileLifecycleService } from './security-profile-lifecycle.service';

/**
 * Platform control-plane routes (feature 33 FR-031). Every one is checked
 * against the platform operator port
 * and the route guard (feature 30 FR-101).
 */
@ApiTags('PlatformSecurityProfiles')
@ApiBearerAuth('supabase-jwt')
@Controller('platform/security-profiles')
@UseGuards(SupabaseGuard, PlatformOperatorIdentityGuard)
export class SecurityProfileLifecycleController {
  constructor(private readonly profiles: SecurityProfileLifecycleService) {}

  @Post('drafts')
  @RequireMfaProof()
  @ProjectResponseOnto(SecurityProfileDraftView)
  @ApiOperation({ summary: 'Draft a security profile version' })
  @ApiResponse({ status: 201, type: SecurityProfileDraftView })
  @ApiResponse({ status: 403, description: 'Not a platform operator' })
  draft(@Body() dto: SecurityProfileDraftDto, @Request() req: ExpressRequest) {
    return this.profiles.draft(req.user?.sub, dto);
  }

  @Post('drafts/:draftId/publish')
  @RequireMfaProof()
  @ProjectResponseOnto(SecurityProfilePublicationView)
  @ApiOperation({ summary: 'Approve a draft as a different operator' })
  @ApiResponse({ status: 201, type: SecurityProfilePublicationView })
  @ApiResponse({ status: 403, description: 'Not an approver, or the drafter' })
  @ApiResponse({ status: 409, description: 'Stale or unacknowledged' })
  publish(
    @Param('draftId', ParseUUIDPipe) draftId: string,
    @Body() dto: SecurityProfilePublicationDto,
    @Request() req: ExpressRequest,
  ) {
    return this.profiles.publish(req.user?.sub, draftId, dto);
  }

  @Get('drafts')
  @ProjectResponseOnto(SecurityProfileDraftPage)
  @ApiOperation({ summary: 'List the drafts of one profile' })
  @ApiResponse({ status: 200, type: SecurityProfileDraftPage })
  drafts(
    @Query() query: SecurityProfileQueryDto,
    @Request() req: ExpressRequest,
  ) {
    const { profile_id, ...page } = query;
    return this.profiles.listDrafts(req.user?.sub, profile_id, page);
  }

  @Get('versions')
  @ProjectResponseOnto(SecurityProfileVersionPage)
  @ApiOperation({ summary: 'List the published versions of one profile' })
  @ApiResponse({ status: 200, type: SecurityProfileVersionPage })
  versions(
    @Query() query: SecurityProfileQueryDto,
    @Request() req: ExpressRequest,
  ) {
    const { profile_id, ...page } = query;
    return this.profiles.listVersions(req.user?.sub, profile_id, page);
  }

  @Get('in-force')
  @ProjectResponseOnto(SecurityProfileInForceView)
  @ApiOperation({ summary: 'The version this deployment is bound to' })
  @ApiResponse({ status: 200, type: SecurityProfileInForceView })
  inForce(@Request() req: ExpressRequest) {
    return this.profiles.inForce(req.user?.sub);
  }
}
