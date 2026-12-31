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
import { SupabaseGuard } from '../../auth/supabase.guard';
import { SecurityConfigurationAct } from '../../platform/security-configuration-duty.guard';
import { requestGrantPrincipalId } from '../request-identity';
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
 * Platform control-plane routes (feature 33 FR-031). Each handler names its act;
 * INV-AUTHZ-596 decides it on the exact roster duty.
 */
@ApiTags('PlatformSecurityProfiles')
@ApiBearerAuth('supabase-jwt')
@Controller('platform/security-profiles')
@UseGuards(SupabaseGuard)
export class SecurityProfileLifecycleController {
  constructor(private readonly profiles: SecurityProfileLifecycleService) {}

  @Post('drafts')
  @SecurityConfigurationAct('platform.security_profile', 'draft')
  @ProjectResponseOnto(SecurityProfileDraftView)
  @ApiOperation({ summary: 'Draft a security profile version' })
  @ApiResponse({ status: 201, type: SecurityProfileDraftView })
  @ApiResponse({ status: 403, description: 'Not a platform operator' })
  draft(@Body() dto: SecurityProfileDraftDto, @Request() req: ExpressRequest) {
    return this.profiles.draft(requestGrantPrincipalId(req), dto);
  }

  @Post('drafts/:draftId/publish')
  @SecurityConfigurationAct('platform.security_profile', 'approve')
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
    return this.profiles.publish(requestGrantPrincipalId(req), draftId, dto);
  }

  @Get('drafts')
  @SecurityConfigurationAct('platform.security_profile', 'read')
  @ProjectResponseOnto(SecurityProfileDraftPage)
  @ApiOperation({ summary: 'List the drafts of one profile' })
  @ApiResponse({ status: 200, type: SecurityProfileDraftPage })
  drafts(
    @Query() query: SecurityProfileQueryDto,
    @Request() req: ExpressRequest,
  ) {
    const { profile_id, ...page } = query;
    return this.profiles.listDrafts(
      requestGrantPrincipalId(req),
      profile_id,
      page,
    );
  }

  @Get('versions')
  @SecurityConfigurationAct('platform.security_profile', 'read')
  @ProjectResponseOnto(SecurityProfileVersionPage)
  @ApiOperation({ summary: 'List the published versions of one profile' })
  @ApiResponse({ status: 200, type: SecurityProfileVersionPage })
  versions(
    @Query() query: SecurityProfileQueryDto,
    @Request() req: ExpressRequest,
  ) {
    const { profile_id, ...page } = query;
    return this.profiles.listVersions(
      requestGrantPrincipalId(req),
      profile_id,
      page,
    );
  }

  @Get('in-force')
  @SecurityConfigurationAct('platform.security_profile', 'read')
  @ProjectResponseOnto(SecurityProfileInForceView)
  @ApiOperation({ summary: 'The version this deployment is bound to' })
  @ApiResponse({ status: 200, type: SecurityProfileInForceView })
  inForce(@Request() req: ExpressRequest) {
    return this.profiles.inForce(requestGrantPrincipalId(req));
  }
}
