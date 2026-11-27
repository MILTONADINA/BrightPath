import {
  Body,
  Controller,
  Delete,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Req,
  UseFilters,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiOkResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { RolesGuard } from '../auth/roles.guard';
import { SkipRoles } from '../auth/skip-roles.decorator';
import { SupabaseGuard } from '../auth/supabase.guard';
import { CounselingActor, counselingActor } from './counseling-actor';
import { CounselingDenialAuditFilter } from './counseling-denial-audit.filter';
import { CounselingIdempotencyGuard } from './counseling-idempotency.guard';
import {
  CounselingOperation,
  CounselingProfileGuard,
} from './counseling-profile.guard';
import { CounselingSupportActionService } from './counseling-support-action.service';
import { CounselingSupportPlanService } from './counseling-support-plan.service';
import {
  ShareSupportActionDto,
  SupportActionDto,
  SupportPlanDto,
  UpsertSupportPlanDto,
} from './dto/support-plan.dto';

/**
 * Support plan routes (FR-006). Authority is the plan capability plus a current
 * assignment, never a role label. Every effectful route requires the
 * Idempotency-Key header. The release profile admits no counseling operation
 * (FR-009), so the profile guard answers 404 first.
 */
@ApiTags('Counseling')
@ApiBearerAuth('supabase-jwt')
@Controller('counseling/cases/:caseId/support-plan')
@CounselingOperation('counseling.support-plan')
@UseGuards(SupabaseGuard, CounselingProfileGuard, RolesGuard)
@UseFilters(CounselingDenialAuditFilter)
export class CounselingSupportPlanController {
  constructor(
    private readonly plans: CounselingSupportPlanService,
    private readonly shares: CounselingSupportActionService,
  ) {}

  @Put()
  @SkipRoles()
  @UseGuards(CounselingIdempotencyGuard)
  @Throttle({ long: { limit: 60, ttl: 60000 } })
  @ApiOperation({ summary: 'Save a support plan version against a base' })
  @ApiParam({ name: 'caseId', format: 'uuid' })
  @ApiOkResponse({ type: SupportPlanDto })
  upsertPlan(
    @Param('caseId', ParseUUIDPipe) caseId: string,
    @Body() dto: UpsertSupportPlanDto,
    @Req() req: RoleScopedRequest,
  ): Promise<SupportPlanDto> {
    const actor: CounselingActor = counselingActor(req);
    return this.plans.upsertPlan(actor, caseId, dto);
  }

  @Post('actions')
  @SkipRoles()
  @UseGuards(CounselingIdempotencyGuard)
  @Throttle({ long: { limit: 60, ttl: 60000 } })
  @ApiOperation({
    summary: 'Share one action with one recipient (no case detail returned)',
  })
  @ApiParam({ name: 'caseId', format: 'uuid' })
  @ApiCreatedResponse({ type: SupportActionDto })
  share(
    @Param('caseId', ParseUUIDPipe) caseId: string,
    @Body() dto: ShareSupportActionDto,
    @Req() req: RoleScopedRequest,
  ): Promise<SupportActionDto> {
    const actor: CounselingActor = counselingActor(req);
    return this.shares.share(actor, caseId, dto);
  }

  @Delete('actions/:actionId/share')
  @SkipRoles()
  @HttpCode(HttpStatus.NO_CONTENT)
  @UseGuards(CounselingIdempotencyGuard)
  @Throttle({ long: { limit: 60, ttl: 60000 } })
  @ApiOperation({ summary: 'Withdraw a shared action from its recipient' })
  @ApiParam({ name: 'caseId', format: 'uuid' })
  @ApiParam({ name: 'actionId', format: 'uuid' })
  @ApiNoContentResponse({ description: 'Share withdrawn; no body' })
  async withdraw(
    @Param('caseId', ParseUUIDPipe) caseId: string,
    @Param('actionId', ParseUUIDPipe) actionId: string,
    @Req() req: RoleScopedRequest,
  ): Promise<void> {
    const actor: CounselingActor = counselingActor(req);
    await this.shares.withdraw(actor, caseId, actionId);
  }
}
