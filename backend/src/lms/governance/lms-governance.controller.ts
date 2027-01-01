import {
  Body,
  Controller,
  Get,
  Param,
  ParseEnumPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiConflictResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import type { AuthenticatedRequest } from '../../auth/authenticated-request.interface';
import { SkipRoles } from '../../auth/skip-roles.decorator';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { ProjectedResponse } from '../../common/validation/response-projection';
import {
  GOVERNANCE_FAMILIES,
  GovernanceChoices,
  type GovernanceFamily,
  GovernanceHistoryQuery,
  GovernanceSourcesQuery,
  LmsGovernanceHistoryPageDto,
  LmsGovernancePublishDto,
  LmsGovernanceVersionDto,
} from './lms-governance.dto';
import { LmsGovernanceGuard } from './lms-governance.guard';
import { LmsGovernanceService } from './lms-governance.service';

const FAMILY = new ParseEnumPipe(GOVERNANCE_FAMILIES);
@ApiTags('LMS Governance')
@ApiBearerAuth('supabase-jwt')
@ApiParam({ name: 'family', enum: GOVERNANCE_FAMILIES })
@Controller('lms/governance/:family')
@UseGuards(SupabaseGuard, LmsGovernanceGuard)
export class LmsGovernanceController {
  constructor(private readonly governance: LmsGovernanceService) {}

  @Get('sources')
  @SkipRoles()
  @ApiOperation({ summary: 'List school evidence available for review' })
  @ProjectedResponse(GovernanceChoices)
  sources(
    @Req() req: AuthenticatedRequest,
    @Param('family', FAMILY) family: GovernanceFamily,
    @Query() query: GovernanceSourcesQuery,
  ) {
    return this.governance.sources(req, family, query);
  }

  @Get('versions')
  @SkipRoles()
  @ApiOperation({ summary: 'Immutable school review history, newest first' })
  @ProjectedResponse(LmsGovernanceHistoryPageDto)
  history(
    @Req() req: AuthenticatedRequest,
    @Param('family', FAMILY) family: GovernanceFamily,
    @Query() query: GovernanceHistoryQuery,
  ) {
    return this.governance.history(req, family, query);
  }

  @Post('versions')
  @SkipRoles()
  @ApiOperation({
    summary:
      'Draft, publish or withdraw a school review, not a release admission',
  })
  @ApiConflictResponse({
    description: 'Stale evidence, conflict or self approval',
  })
  @ProjectedResponse(LmsGovernanceVersionDto, { created: true })
  publish(
    @Req() req: AuthenticatedRequest,
    @Param('family', FAMILY) family: GovernanceFamily,
    @Body() dto: LmsGovernancePublishDto,
  ) {
    return this.governance.publish(req, family, dto);
  }
}
