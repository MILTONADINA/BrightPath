import {
  Body,
  Controller,
  Get,
  Post,
  Query,
  Req,
  UseFilters,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiTags,
  ApiCreatedResponse,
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
import { CounselingReferralsService } from './counseling-referrals.service';
import {
  CreateReferralDto,
  ReferralPageDto,
  ReferralPageQueryDto,
  ReferralStatusDto,
} from './dto/referral.dto';

/**
 * Referral routes. Authority is the referral capability plus a class
 * relationship (FR-007), never a role list, so the routes declare @SkipRoles().
 * The release profile admits no counseling operation (FR-009), so the profile
 * guard answers 404 before a handler runs.
 */
@ApiTags('Counseling')
@ApiBearerAuth('supabase-jwt')
@Controller('counseling/referrals')
@CounselingOperation('counseling.referrals')
@UseGuards(SupabaseGuard, CounselingProfileGuard, RolesGuard)
@UseFilters(CounselingDenialAuditFilter)
export class CounselingReferralsController {
  constructor(private readonly service: CounselingReferralsService) {}

  @Post()
  @SkipRoles()
  @UseGuards(CounselingIdempotencyGuard)
  @Throttle({ long: { limit: 20, ttl: 60000 } })
  @ApiOperation({ summary: 'Create a minimum-data referral (one per intent)' })
  @ApiCreatedResponse({ type: ReferralStatusDto })
  createReferral(
    @Body() dto: CreateReferralDto,
    @Req() req: RoleScopedRequest,
  ): Promise<ReferralStatusDto> {
    const actor: CounselingActor = counselingActor(req);
    return this.service.createReferral(actor, dto);
  }

  @Get('mine')
  @SkipRoles()
  @Throttle({ long: { limit: 120, ttl: 60000 } })
  @ApiOperation({ summary: 'List my referrals (status projection only)' })
  @ApiOkResponse({ type: ReferralPageDto })
  listMine(
    @Query() query: ReferralPageQueryDto,
    @Req() req: RoleScopedRequest,
  ): Promise<ReferralPageDto> {
    const actor: CounselingActor = counselingActor(req);
    return this.service.listMine(actor, query);
  }
}
