import {
  Body,
  Controller,
  Get,
  Param,
  ParseEnumPipe,
  ParseIntPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiConflictResponse,
  ApiNotFoundResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import type { AuthenticatedRequest } from '../../auth/authenticated-request.interface';
import { RolesGuard } from '../../auth/roles.guard';
import { SkipRoles } from '../../auth/skip-roles.decorator';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { ProjectedResponse } from '../../common/validation/response-projection';
import { LMS_APPROVER_FAMILIES } from '../lms-approver-families';
import { LmsLifecycleScope } from '../lms-lifecycle-scope.service';
import { LmsHistoryQueryDto, LmsSchoolQueryDto } from '../lms-lifecycle.dto';
import type { GovernanceFamily } from './lms-governance.contract';
import {
  LmsGovernanceHistoryPageDto,
  GOVERNANCE_FAMILIES,
  LmsGovernancePublishDto,
  LmsGovernanceVersionDto,
  PUBLISHABLE_GOVERNANCE_FAMILIES,
} from './lms-governance.dto';
import {
  governanceView,
  LmsGovernanceReads,
} from './lms-governance-reads.service';
import {
  LmsGovernanceApproverGuard,
  provenRefusal,
} from './drafts/lms-governance-approver.guard';
import { LmsGovernanceService } from './lms-governance.service';

const FAMILY = new ParseEnumPipe(GOVERNANCE_FAMILIES);

/** Publish (and withdraw, by a withdrawn source) and read governed versions. */
@ApiTags('LMS Governance')
@ApiBearerAuth('supabase-jwt')
@ApiNotFoundResponse({ description: 'Not found in this school' })
@ApiConflictResponse({ description: 'Not available, with a stable code' })
@Controller('lms/governance/:family')
@UseGuards(SupabaseGuard, RolesGuard)
export class LmsGovernanceController {
  constructor(
    private readonly scope: LmsLifecycleScope,
    private readonly governance: LmsGovernanceService,
    private readonly reads: LmsGovernanceReads,
  ) {}

  @Post('versions')
  @UseGuards(LmsGovernanceApproverGuard)
  @SkipRoles()
  @ApiOperation({ summary: 'Publish the version a retained source states' })
  @ProjectedResponse(LmsGovernanceVersionDto, { created: true })
  async publish(
    @Req() req: AuthenticatedRequest,
    @Param('family', new ParseEnumPipe(PUBLISHABLE_GOVERNANCE_FAMILIES))
    family: GovernanceFamily,
    @Body() dto: LmsGovernancePublishDto,
  ): Promise<LmsGovernanceVersionDto> {
    const { schoolId, ...command } = dto;
    return provenRefusal(async () => {
      const actor = await this.scope.resolve(req, schoolId);
      return governanceView(
        await this.governance.publish(
          { ...actor, sessionId: req.user?.sessionId },
          { ...command, family },
        ),
      );
    });
  }

  @Get('current')
  @SkipRoles()
  @ApiOperation({ summary: 'The version in force now' })
  @ProjectedResponse(LmsGovernanceVersionDto)
  async current(
    @Req() req: AuthenticatedRequest,
    @Param('family', FAMILY) family: GovernanceFamily,
    @Query() query: LmsSchoolQueryDto,
  ): Promise<LmsGovernanceVersionDto> {
    return this.reads.current(
      await this.reader(req, query.schoolId, family),
      family,
    );
  }

  @Get('versions')
  @SkipRoles()
  @ApiOperation({ summary: 'Version history, newest first' })
  @ProjectedResponse(LmsGovernanceHistoryPageDto)
  async history(
    @Req() req: AuthenticatedRequest,
    @Param('family', FAMILY) family: GovernanceFamily,
    @Query() query: LmsHistoryQueryDto,
  ): Promise<LmsGovernanceHistoryPageDto> {
    const actor = await this.reader(req, query.schoolId, family);
    return this.reads.history(actor, family, query);
  }

  @Get('versions/:version')
  @SkipRoles()
  @ApiOperation({ summary: 'One exact version, unchanged' })
  @ProjectedResponse(LmsGovernanceVersionDto)
  async version(
    @Req() req: AuthenticatedRequest,
    @Param('family', FAMILY) family: GovernanceFamily,
    @Param('version', ParseIntPipe) version: number,
    @Query() query: LmsSchoolQueryDto,
  ): Promise<LmsGovernanceVersionDto> {
    const actor = await this.reader(req, query.schoolId, family);
    return this.reads.version(actor, family, version);
  }

  private reader(
    req: AuthenticatedRequest,
    schoolId: string,
    family: GovernanceFamily,
  ) {
    return this.scope.governanceReader(
      req,
      schoolId,
      family === 'lms_capability_profile'
        ? null
        : LMS_APPROVER_FAMILIES[family],
    );
  }
}
