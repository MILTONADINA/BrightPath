import {
  Controller,
  Get,
  NotFoundException,
  Param,
  ParseEnumPipe,
  ParseIntPipe,
  ParseUUIDPipe,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiConflictResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import type { AuthenticatedRequest } from '../../auth/authenticated-request.interface';
import { RolesGuard } from '../../auth/roles.guard';
import { SkipRoles } from '../../auth/skip-roles.decorator';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { ProjectedResponse } from '../../common/validation/response-projection';
import { LmsLifecycleScope } from '../lms-lifecycle-scope.service';
import { LmsHistoryQueryDto, LmsSchoolQueryDto } from '../lms-lifecycle.dto';
import { LmsGovernedChainIdPipe } from './lms-governed-chain-id.pipe';
import { LmsGovernedRecordsReads } from './lms-governed-records-reads.service';
import {
  LMS_GOVERNED_FAMILIES,
  type GovernedFamily,
} from './lms-governed-records.contract';
import {
  LmsGovernedHistoryPageDto,
  LmsPendingQueryDto,
  LmsPendingPageDto,
  LmsGovernedRecordViewDto,
} from './lms-governed-records.dto';

const FAMILY = new ParseEnumPipe(LMS_GOVERNED_FAMILIES);

/** For the family's named approver; history pages hold at most 100 rows. */
@ApiTags('LMS Governed Records')
@ApiBearerAuth('supabase-jwt')
@ApiForbiddenResponse({ description: 'Named approver required' })
@ApiNotFoundResponse({ description: 'Not found in this school' })
@ApiConflictResponse({ description: 'Not available, with a stable code' })
@Controller('lms/governed/:family')
@UseGuards(SupabaseGuard, RolesGuard)
export class LmsGovernedRecordsReadsController {
  constructor(
    private readonly scope: LmsLifecycleScope,
    private readonly reads: LmsGovernedRecordsReads,
  ) {}

  @Get('pending')
  @SkipRoles()
  // BM-242: pending catalogue entry only. No signed release list admits it.
  @ApiOperation({ summary: 'Offline quiz proof drafts awaiting my approval' })
  @ProjectedResponse(LmsPendingPageDto)
  async pending(
    @Req() req: AuthenticatedRequest,
    @Param('family', FAMILY) family: GovernedFamily,
    @Query() query: LmsPendingQueryDto,
  ): Promise<LmsPendingPageDto> {
    if (family !== 'offline-quiz-proofs') throw new NotFoundException();
    const actor = await this.scope.governanceReader(
      req,
      query.schoolId,
      'lms.offline_quiz_proofs',
    );
    return this.reads.pending(actor, query);
  }

  @Get('drafts/:draftId')
  @SkipRoles()
  @ApiOperation({ summary: 'One draft awaiting publication' })
  @ProjectedResponse(LmsGovernedRecordViewDto)
  async draft(
    @Req() req: AuthenticatedRequest,
    @Param('family', FAMILY) family: GovernedFamily,
    @Param('draftId', ParseUUIDPipe) draftId: string,
    @Query() query: LmsSchoolQueryDto,
  ): Promise<LmsGovernedRecordViewDto> {
    const actor = await this.scope.resolve(req, query.schoolId);
    return this.reads.draft(actor, family, draftId);
  }

  @Get('chains/:chainId/current')
  @SkipRoles()
  @ApiOperation({ summary: 'The version in force' })
  @ProjectedResponse(LmsGovernedRecordViewDto)
  async current(
    @Req() req: AuthenticatedRequest,
    @Param('family', FAMILY) family: GovernedFamily,
    @Param('chainId', LmsGovernedChainIdPipe) chainId: string,
    @Query() query: LmsSchoolQueryDto,
  ): Promise<LmsGovernedRecordViewDto> {
    const actor = await this.scope.resolve(req, query.schoolId);
    return this.reads.current(actor, family, chainId);
  }

  @Get('chains/:chainId/versions')
  @SkipRoles()
  @ApiOperation({ summary: 'Published versions, newest first' })
  @ProjectedResponse(LmsGovernedHistoryPageDto)
  async history(
    @Req() req: AuthenticatedRequest,
    @Param('family', FAMILY) family: GovernedFamily,
    @Param('chainId', LmsGovernedChainIdPipe) chainId: string,
    @Query() query: LmsHistoryQueryDto,
  ): Promise<LmsGovernedHistoryPageDto> {
    const actor = await this.scope.resolve(req, query.schoolId);
    return this.reads.history(actor, family, chainId, query);
  }

  @Get('chains/:chainId/versions/:version')
  @SkipRoles()
  @ApiOperation({ summary: 'One exact published version' })
  @ProjectedResponse(LmsGovernedRecordViewDto)
  async version(
    @Req() req: AuthenticatedRequest,
    @Param('family', FAMILY) family: GovernedFamily,
    @Param('chainId', LmsGovernedChainIdPipe) chainId: string,
    @Param('version', ParseIntPipe) version: number,
    @Query() query: LmsSchoolQueryDto,
  ): Promise<LmsGovernedRecordViewDto> {
    const actor = await this.scope.resolve(req, query.schoolId);
    return this.reads.exact(actor, family, chainId, version);
  }
}
