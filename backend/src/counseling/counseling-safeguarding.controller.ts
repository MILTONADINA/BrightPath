import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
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
import { CounselingSafeguardingService } from './counseling-safeguarding.service';
import {
  HoldDto,
  HoldPageDto,
  HoldPageQueryDto,
  PlaceHoldDto,
  ReleaseHoldDto,
} from './dto/safeguarding.dto';

/**
 * Safeguarding hold routes (FR-005). Authority is the hold capabilities plus,
 * for reads and placement, a current case assignment; never a role list.
 * The release profile admits no counseling operation (FR-009), so the profile
 * guard answers 404 before a handler runs.
 */
@ApiTags('Counseling')
@ApiBearerAuth('supabase-jwt')
@Controller('counseling/cases/:caseId/safeguarding-holds')
@CounselingOperation('counseling.safeguarding-holds')
@UseGuards(SupabaseGuard, CounselingProfileGuard, RolesGuard)
@UseFilters(CounselingDenialAuditFilter)
export class CounselingSafeguardingController {
  constructor(private readonly service: CounselingSafeguardingService) {}

  @Get()
  @SkipRoles()
  @Throttle({ long: { limit: 120, ttl: 60000 } })
  @ApiOperation({ summary: 'List safeguarding holds for a case' })
  @ApiParam({ name: 'caseId', format: 'uuid' })
  @ApiOkResponse({ type: HoldPageDto })
  listHolds(
    @Param('caseId', ParseUUIDPipe) caseId: string,
    @Query() query: HoldPageQueryDto,
    @Req() req: RoleScopedRequest,
  ): Promise<HoldPageDto> {
    const actor: CounselingActor = counselingActor(req);
    return this.service.listHolds(actor, caseId, query);
  }

  @Post()
  @SkipRoles()
  @UseGuards(CounselingIdempotencyGuard)
  @Throttle({ long: { limit: 10, ttl: 60000 } })
  @ApiOperation({ summary: 'Place a safeguarding evidence hold' })
  @ApiParam({ name: 'caseId', format: 'uuid' })
  @ApiCreatedResponse({ type: HoldDto })
  placeHold(
    @Param('caseId', ParseUUIDPipe) caseId: string,
    @Body() dto: PlaceHoldDto,
    @Req() req: RoleScopedRequest,
  ): Promise<HoldDto> {
    const actor: CounselingActor = counselingActor(req);
    return this.service.placeHold(actor, caseId, dto);
  }

  @Post(':holdId/release')
  @SkipRoles()
  @HttpCode(HttpStatus.OK)
  @UseGuards(CounselingIdempotencyGuard)
  @Throttle({ long: { limit: 10, ttl: 60000 } })
  @ApiOperation({
    summary: 'Release a safeguarding hold (refused under legal hold)',
  })
  @ApiParam({ name: 'caseId', format: 'uuid' })
  @ApiParam({ name: 'holdId', format: 'uuid' })
  @ApiOkResponse({ type: HoldDto })
  releaseHold(
    @Param('caseId', ParseUUIDPipe) caseId: string,
    @Param('holdId', ParseUUIDPipe) holdId: string,
    @Body() dto: ReleaseHoldDto,
    @Req() req: RoleScopedRequest,
  ): Promise<HoldDto> {
    const actor: CounselingActor = counselingActor(req);
    return this.service.releaseHold(actor, caseId, holdId, dto);
  }
}
