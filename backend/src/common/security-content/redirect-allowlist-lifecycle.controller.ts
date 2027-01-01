import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import type { AuthenticatedRequest as Request } from '../../auth/authenticated-request.interface';
import { RecentReauthGuard } from '../../auth/recent-reauth.guard';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { PlatformOperatorGrantGuard } from '../../platform/platform-operator-grant.guard';
import { requestGrantPrincipalId } from '../request-identity';
import { ReplayedThrough } from '../interceptors/idempotency.interceptor';
import { ProjectResponseOnto } from '../validation/response-projection';
import {
  RedirectDraftPage,
  RedirectEndingDto,
  RedirectEndingView,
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
import { RedirectOperatorDutyGuard } from './redirect-allowlist-duty.guard';
import { redirectReplayedWhileProven } from './redirect-allowlist-replay.view';
import type { Acting } from './redirect-allowlist-act.helper';

/** Who acts and the provider session their second factor belongs to. */
const actingOf = (req: Request): Acting => ({
  personId: requestGrantPrincipalId(req),
  sessionId: req.user?.sessionId ?? null,
});

/**
 * Platform control-plane routes (feature 33 FR-032): a live platform-operator
 * grant on every route, never while impersonating, and a fresh step-up on the
 * three writes.
 */
@ApiTags('PlatformRedirectAllowlist')
@ApiBearerAuth('supabase-jwt')
@Controller('platform/redirect-allowlist')
@UseGuards(SupabaseGuard, PlatformOperatorGrantGuard)
export class RedirectAllowlistLifecycleController {
  constructor(private readonly allowlist: RedirectAllowlistLifecycleService) {}

  @Post('drafts')
  @UseGuards(RecentReauthGuard, RedirectOperatorDutyGuard)
  @ReplayedThrough(redirectReplayedWhileProven)
  @ProjectResponseOnto(RedirectDraftView)
  @ApiOperation({ summary: 'Draft the list of exact origins of a surface' })
  @ApiResponse({ status: 201, type: RedirectDraftView })
  @ApiResponse({ status: 403, description: 'Not an operator, or no step-up' })
  draft(@Body() dto: RedirectVersionDraftDto, @Req() req: Request) {
    return this.allowlist.draft(actingOf(req), dto);
  }

  @Post('drafts/:draftId/publish')
  @UseGuards(RecentReauthGuard, RedirectOperatorDutyGuard)
  @ReplayedThrough(redirectReplayedWhileProven)
  @ProjectResponseOnto(RedirectVersionView)
  @ApiOperation({ summary: 'Approve a draft as a different operator' })
  @ApiResponse({ status: 201, type: RedirectVersionView })
  @ApiResponse({ status: 403, description: 'Not an approver, or the drafter' })
  @ApiResponse({ status: 409, description: 'Stale or already published' })
  publish(
    @Param('draftId', ParseUUIDPipe) draftId: string,
    @Body() dto: RedirectPublicationDto,
    @Req() req: Request,
  ) {
    return this.allowlist.publish(actingOf(req), draftId, dto);
  }

  @Post('endings')
  @UseGuards(RecentReauthGuard, RedirectOperatorDutyGuard)
  @ReplayedThrough(redirectReplayedWhileProven)
  @ProjectResponseOnto(RedirectEndingView)
  @ApiOperation({ summary: 'End one origin of a surface' })
  @ApiResponse({ status: 201, type: RedirectEndingView })
  @ApiResponse({ status: 403, description: 'Not an operator, or no step-up' })
  @ApiResponse({ status: 422, description: 'Not admitted, or the own origin' })
  end(@Body() dto: RedirectEndingDto, @Req() req: Request) {
    return this.allowlist.end(actingOf(req), dto);
  }

  @Get('drafts')
  @ProjectResponseOnto(RedirectDraftPage)
  @ApiOperation({ summary: 'List the drafts of one surface' })
  @ApiResponse({ status: 200, type: RedirectDraftPage })
  drafts(@Query() query: RedirectPageQueryDto, @Req() req: Request) {
    const { surface, ...page } = query;
    return this.allowlist.listDrafts(
      requestGrantPrincipalId(req),
      surface,
      page,
    );
  }

  @Get('versions')
  @ProjectResponseOnto(RedirectVersionPage)
  @ApiOperation({ summary: 'List the published versions of one surface' })
  @ApiResponse({ status: 200, type: RedirectVersionPage })
  versions(@Query() query: RedirectPageQueryDto, @Req() req: Request) {
    const { surface, ...page } = query;
    return this.allowlist.listVersions(
      requestGrantPrincipalId(req),
      surface,
      page,
    );
  }

  @Get('in-force')
  @ProjectResponseOnto(RedirectInForceView)
  @ApiOperation({ summary: 'The published origins the reader uses now' })
  @ApiResponse({ status: 200, type: RedirectInForceView })
  inForce(@Query() query: RedirectSurfaceQueryDto, @Req() req: Request) {
    return this.allowlist.inForce(requestGrantPrincipalId(req), query.surface);
  }
}
