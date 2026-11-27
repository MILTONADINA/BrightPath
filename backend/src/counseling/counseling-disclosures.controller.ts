import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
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
import { CounselingDisclosureService } from './counseling-disclosure.service';
import { CounselingIdempotencyGuard } from './counseling-idempotency.guard';
import {
  CounselingOperation,
  CounselingProfileGuard,
} from './counseling-profile.guard';
import {
  DecideDisclosureDto,
  DisclosureDecisionDto,
  DisclosureRequestDto,
  RequestDisclosureDto,
} from './dto/disclosure.dto';

/**
 * Disclosure routes (FR-003). Authority is the disclose request or authorize
 * capability plus, for requests, a current case assignment; never a role list.
 * The release profile admits no counseling operation (FR-009), so the profile
 * guard answers 404 before a handler runs.
 */
@ApiTags('Counseling')
@ApiBearerAuth('supabase-jwt')
@Controller('counseling/cases/:caseId/disclosures')
@CounselingOperation('counseling.disclosures')
@UseGuards(SupabaseGuard, CounselingProfileGuard, RolesGuard)
@UseFilters(CounselingDenialAuditFilter)
export class CounselingDisclosuresController {
  constructor(private readonly service: CounselingDisclosureService) {}

  @Post()
  @SkipRoles()
  @UseGuards(CounselingIdempotencyGuard)
  @Throttle({ long: { limit: 10, ttl: 60000 } })
  @ApiOperation({
    summary: 'Request an authorized minimum disclosure (stays PENDING)',
  })
  @ApiParam({ name: 'caseId', format: 'uuid' })
  @ApiCreatedResponse({ type: DisclosureRequestDto })
  requestDisclosure(
    @Param('caseId', ParseUUIDPipe) caseId: string,
    @Body() dto: RequestDisclosureDto,
    @Req() req: RoleScopedRequest,
  ): Promise<DisclosureRequestDto> {
    const actor: CounselingActor = counselingActor(req);
    return this.service.requestDisclosure(actor, caseId, dto);
  }

  @Post(':disclosureId/decision')
  @SkipRoles()
  @HttpCode(HttpStatus.OK)
  @UseGuards(CounselingIdempotencyGuard)
  @Throttle({ long: { limit: 10, ttl: 60000 } })
  @ApiOperation({ summary: 'Approve or reject a PENDING disclosure' })
  @ApiParam({ name: 'caseId', format: 'uuid' })
  @ApiParam({ name: 'disclosureId', format: 'uuid' })
  @ApiOkResponse({ type: DisclosureDecisionDto })
  decideDisclosure(
    @Param('caseId', ParseUUIDPipe) caseId: string,
    @Param('disclosureId', ParseUUIDPipe) disclosureId: string,
    @Body() dto: DecideDisclosureDto,
    @Req() req: RoleScopedRequest,
  ): Promise<DisclosureDecisionDto> {
    const actor: CounselingActor = counselingActor(req);
    return this.service.decideDisclosure(actor, caseId, disclosureId, dto);
  }
}
