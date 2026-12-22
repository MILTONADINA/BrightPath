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
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import type { AuthenticatedRequest } from '../../auth/authenticated-request.interface';
import { Roles } from '../../auth/roles.decorator';
import { type RoleScopedRequest, RolesGuard } from '../../auth/roles.guard';
import { SkipRoles } from '../../auth/skip-roles.decorator';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { requestRoleScope } from '../../common/request-identity';
import {
  ProjectedResponse,
  ProjectResponseOnto,
} from '../../common/validation/response-projection';
import { LMS_MATERIAL_AUTHOR_ROLES } from '../lms-access-roles';
import { LmsLifecycleScope } from '../lms-lifecycle-scope.service';
import { LmsHistoryQueryDto, LmsSchoolQueryDto } from '../lms-lifecycle.dto';
import type { GovernanceFamily } from './lms-governance.contract';
import {
  GOVERNANCE_FAMILIES,
  LmsGovernancePublishDto,
  LmsGovernanceVersionDto,
  PUBLISHABLE_GOVERNANCE_FAMILIES,
} from './lms-governance.dto';
import {
  governanceView,
  LmsGovernanceReads,
} from './lms-governance-reads.service';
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
    const actor = await this.scope.resolve(req, schoolId);
    return governanceView(
      await this.governance.publish(actor, { ...command, family }),
    );
  }

  @Get('current')
  @Roles(...LMS_MATERIAL_AUTHOR_ROLES)
  @ApiOperation({ summary: 'The version in force now' })
  @ProjectedResponse(LmsGovernanceVersionDto)
  async current(
    @Req() req: RoleScopedRequest,
    @Param('family', FAMILY) family: GovernanceFamily,
    @Query() query: LmsSchoolQueryDto,
  ): Promise<LmsGovernanceVersionDto> {
    return this.reads.current(await this.reader(req, query.schoolId), family);
  }

  @Get('versions')
  @Roles(...LMS_MATERIAL_AUTHOR_ROLES)
  @ApiOperation({ summary: 'Version history, newest first' })
  @ProjectResponseOnto(LmsGovernanceVersionDto)
  @ApiOkResponse({ type: [LmsGovernanceVersionDto] })
  async history(
    @Req() req: RoleScopedRequest,
    @Param('family', FAMILY) family: GovernanceFamily,
    @Query() query: LmsHistoryQueryDto,
  ): Promise<LmsGovernanceVersionDto[]> {
    const actor = await this.reader(req, query.schoolId);
    return this.reads.history(actor, family, query);
  }

  @Get('versions/:version')
  @Roles(...LMS_MATERIAL_AUTHOR_ROLES)
  @ApiOperation({ summary: 'One exact version, unchanged' })
  @ProjectedResponse(LmsGovernanceVersionDto)
  async version(
    @Req() req: RoleScopedRequest,
    @Param('family', FAMILY) family: GovernanceFamily,
    @Param('version', ParseIntPipe) version: number,
    @Query() query: LmsSchoolQueryDto,
  ): Promise<LmsGovernanceVersionDto> {
    const actor = await this.reader(req, query.schoolId);
    return this.reads.version(actor, family, version);
  }

  private reader(req: RoleScopedRequest, schoolId: string) {
    return this.scope.resolve(req, schoolId, requestRoleScope(req));
  }
}
