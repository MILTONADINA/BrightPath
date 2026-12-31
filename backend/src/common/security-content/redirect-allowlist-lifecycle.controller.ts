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
  RedirectDraftPage,
  RedirectDraftView,
  RedirectInForceView,
  RedirectPageQueryDto,
  RedirectPublicationDto,
  RedirectSurfaceQueryDto,
  RedirectVersionDraftDto,
  RedirectVersionPage,
  RedirectVersionView,
} from './redirect-allowlist-lifecycle.dto';
import { RedirectAllowlistLifecycleService } from './redirect-allowlist-lifecycle.service';

/**
 * Platform control-plane routes (feature 33 FR-032). Every one is checked
 * against the platform operator port
 * and the route guard (feature 30 FR-101).
 */
@ApiTags('PlatformRedirectAllowlist')
@ApiBearerAuth('supabase-jwt')
@Controller('platform/redirect-allowlist')
@UseGuards(SupabaseGuard, PlatformOperatorIdentityGuard)
export class RedirectAllowlistLifecycleController {
  constructor(private readonly allowlist: RedirectAllowlistLifecycleService) {}

  @Post('drafts')
  @RequireMfaProof()
  @ProjectResponseOnto(RedirectDraftView)
  @ApiOperation({ summary: 'Draft the list of exact origins of a surface' })
  @ApiResponse({ status: 201, type: RedirectDraftView })
  @ApiResponse({ status: 403, description: 'Not a platform operator' })
  draft(@Body() dto: RedirectVersionDraftDto, @Request() req: ExpressRequest) {
    return this.allowlist.draft(req.user?.sub, dto);
  }

  @Post('drafts/:draftId/publish')
  @RequireMfaProof()
  @ProjectResponseOnto(RedirectVersionView)
  @ApiOperation({ summary: 'Approve a draft as a different operator' })
  @ApiResponse({ status: 201, type: RedirectVersionView })
  @ApiResponse({ status: 403, description: 'Not an approver, or the drafter' })
  @ApiResponse({ status: 409, description: 'Stale or already published' })
  publish(
    @Param('draftId', ParseUUIDPipe) draftId: string,
    @Body() dto: RedirectPublicationDto,
    @Request() req: ExpressRequest,
  ) {
    return this.allowlist.publish(req.user?.sub, draftId, dto);
  }

  @Get('drafts')
  @ProjectResponseOnto(RedirectDraftPage)
  @ApiOperation({ summary: 'List the drafts of one surface' })
  @ApiResponse({ status: 200, type: RedirectDraftPage })
  drafts(@Query() query: RedirectPageQueryDto, @Request() req: ExpressRequest) {
    const { surface, ...page } = query;
    return this.allowlist.listDrafts(req.user?.sub, surface, page);
  }

  @Get('versions')
  @ProjectResponseOnto(RedirectVersionPage)
  @ApiOperation({ summary: 'List the published versions of one surface' })
  @ApiResponse({ status: 200, type: RedirectVersionPage })
  versions(
    @Query() query: RedirectPageQueryDto,
    @Request() req: ExpressRequest,
  ) {
    const { surface, ...page } = query;
    return this.allowlist.listVersions(req.user?.sub, surface, page);
  }

  @Get('in-force')
  @ProjectResponseOnto(RedirectInForceView)
  @ApiOperation({ summary: 'The published origins the reader uses now' })
  @ApiResponse({ status: 200, type: RedirectInForceView })
  inForce(
    @Query() query: RedirectSurfaceQueryDto,
    @Request() req: ExpressRequest,
  ) {
    return this.allowlist.inForce(req.user?.sub, query.surface);
  }
}
