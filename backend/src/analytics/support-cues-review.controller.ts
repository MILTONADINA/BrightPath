import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  NotFoundException,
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
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RoleScopedRequest, RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { assertScopeCoversOrganization } from '../common/organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';
import { analyticsAccessContext } from './analytics-access-scope.helper';
import {
  ReviewSupportCueDto,
  SupportCueQueueQueryDto,
} from './dto/support-cue.dto';
import { SupportCuesService } from './support-cues.service';

/** Reviewer capability; the leaf is checked again in the store (FR-005). */
const REVIEW_ROLES = [
  UserRole.ADMIN,
  UserRole.SCHOOL_ADMIN,
  UserRole.PRINCIPAL,
  UserRole.TEACHER,
] as const;

/**
 * FR-005: the human review queue and review outcomes for support cues. Each
 * cue is read tenant-scoped first and the caller must hold authority in its
 * school before any state change.
 */
@ApiTags('Analytics')
@ApiBearerAuth('supabase-jwt')
@Controller('analytics/support-cues')
@UseGuards(SupabaseGuard, RolesGuard)
export class SupportCuesReviewController {
  constructor(
    private readonly cues: SupportCuesService,
    private readonly prisma: PrismaService,
  ) {}

  @Get('review-queue')
  @Roles(...REVIEW_ROLES)
  @ApiOperation({ summary: 'Open support cues awaiting human review (<= 100)' })
  @ApiResponse({ status: 200, description: 'Review queue page' })
  @ApiResponse({ status: 403, description: 'Caller not scoped to the school' })
  async reviewQueue(
    @Query() query: SupportCueQueueQueryDto,
    @Req() req: RoleScopedRequest,
  ) {
    const context = analyticsAccessContext(req);
    assertScopeCoversOrganization(
      context.organizationScope,
      query.organization_id,
      'that school',
    );
    return this.cues.listReviewQueue(
      { tenantId: context.tenantId, organizationId: query.organization_id },
      req.user.sub,
      query.cursor ?? null,
      query.limit ?? 50,
    );
  }

  @Post(':cueId/review')
  @HttpCode(HttpStatus.OK)
  @Roles(...REVIEW_ROLES)
  @ApiOperation({ summary: 'Record a human review outcome for a support cue' })
  @ApiParam({ name: 'cueId', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Review recorded' })
  @ApiResponse({ status: 403, description: 'Caller not scoped to the school' })
  @ApiResponse({ status: 404, description: 'Cue not found in scope' })
  @ApiResponse({
    status: 409,
    description: 'Cue already closed by another review',
  })
  async reviewCue(
    @Param('cueId', ParseUUIDPipe) cueId: string,
    @Body() dto: ReviewSupportCueDto,
    @Req() req: RoleScopedRequest,
  ) {
    const context = analyticsAccessContext(req);
    const cue = await this.prisma.support_cues.findFirst({
      where: { id: cueId, tenant_id: context.tenantId },
      select: { organization_id: true },
    });
    if (!cue) {
      throw new NotFoundException({ code: 'SUPPORT_CUE.NOT_FOUND' });
    }
    assertScopeCoversOrganization(
      context.organizationScope,
      cue.organization_id,
      'that school',
    );
    return this.cues.reviewCue(
      { tenantId: context.tenantId, organizationId: cue.organization_id },
      req.user.sub,
      cueId,
      dto.outcome,
      new Date(),
    );
  }
}
