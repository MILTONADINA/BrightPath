import {
  Controller,
  Get,
  Param,
  ParseEnumPipe,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { RolesGuard } from '../../auth/roles.guard';
import { SkipRoles } from '../../auth/skip-roles.decorator';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { ProjectedResponse } from '../../common/validation/response-projection';
import type { GovernedRequest } from './lms-governed-authority';
import { LmsGovernedRecordsReads } from './lms-governed-records-reads.service';
import {
  LMS_GOVERNED_FAMILIES,
  type GovernedFamily,
} from './lms-governed-records.contract';
import {
  LmsContributionPageDto,
  LmsGovernedContributionsQueryDto,
  LmsGovernedRecordPageDto,
  LmsGovernedRecordsQueryDto,
} from './lms-governed-records.dto';

const FAMILY = new ParseEnumPipe(LMS_GOVERNED_FAMILIES);

/** For the family's drafter or named approver; 50 rows a page. */
@ApiTags('LMS Governed Records')
@ApiBearerAuth('supabase-jwt')
@ApiForbiddenResponse({ description: 'Named drafter or approver needed' })
@ApiNotFoundResponse({ description: 'Not found in this school' })
@Controller('lms/governed/:family')
@UseGuards(SupabaseGuard, RolesGuard)
export class LmsGovernedRecordsReadsController {
  constructor(private readonly reads: LmsGovernedRecordsReads) {}

  @Get('records')
  @SkipRoles()
  @ApiOperation({ summary: 'Records newest first, or one chain’s history' })
  @ProjectedResponse(LmsGovernedRecordPageDto)
  async records(
    @Req() req: GovernedRequest,
    @Param('family', FAMILY) family: GovernedFamily,
    @Query() query: LmsGovernedRecordsQueryDto,
  ): Promise<LmsGovernedRecordPageDto> {
    return this.reads.records(req, family, query);
  }

  @Get('contributions')
  @SkipRoles()
  @ApiOperation({ summary: 'Discussion posts a record can name' })
  @ProjectedResponse(LmsContributionPageDto)
  async contributions(
    @Req() req: GovernedRequest,
    @Param('family', FAMILY) family: GovernedFamily,
    @Query() query: LmsGovernedContributionsQueryDto,
  ): Promise<LmsContributionPageDto> {
    return this.reads.contributions(req, family, query);
  }
}
