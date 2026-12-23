import {
  Controller,
  Get,
  Param,
  ParseEnumPipe,
  ParseIntPipe,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiConflictResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import type { AuthenticatedRequest } from '../../auth/authenticated-request.interface';
import { RolesGuard } from '../../auth/roles.guard';
import { SkipRoles } from '../../auth/skip-roles.decorator';
import { SupabaseGuard } from '../../auth/supabase.guard';
import {
  ProjectedResponse,
  ProjectResponseOnto,
} from '../../common/validation/response-projection';
import { LmsLifecycleScope } from '../lms-lifecycle-scope.service';
import { LmsHistoryQueryDto, LmsSchoolQueryDto } from '../lms-lifecycle.dto';
import type { AccessFamily } from './access-governance';
import { LmsAccessReads } from './lms-access-reads.service';
import { ACCESS_FAMILIES, LmsAccessPolicyViewDto } from './lms-access.dto';

const FAMILY = new ParseEnumPipe(ACCESS_FAMILIES);

/** Current and exact access-policy versions, for that family's named approver. */
@ApiTags('LMS Access')
@ApiBearerAuth('supabase-jwt')
@ApiForbiddenResponse({ description: 'Named approver required' })
@ApiNotFoundResponse({ description: 'Not found in this school' })
@ApiConflictResponse({ description: 'Not available, with a stable code' })
@Controller('lms/access/policies/:family')
@UseGuards(SupabaseGuard, RolesGuard)
export class LmsAccessPolicyReadsController {
  constructor(
    private readonly scope: LmsLifecycleScope,
    private readonly reads: LmsAccessReads,
  ) {}

  @Get('current')
  @SkipRoles()
  @ApiOperation({ summary: 'The access policy in force now' })
  @ProjectedResponse(LmsAccessPolicyViewDto)
  async current(
    @Req() req: AuthenticatedRequest,
    @Param('family', FAMILY) family: AccessFamily,
    @Query() query: LmsSchoolQueryDto,
  ): Promise<LmsAccessPolicyViewDto> {
    return this.reads.currentPolicy(
      await this.actor(req, query.schoolId),
      family,
    );
  }

  @Get('versions')
  @SkipRoles()
  @ApiOperation({ summary: 'Access policy history, newest first' })
  @ProjectResponseOnto(LmsAccessPolicyViewDto)
  @ApiOkResponse({ type: [LmsAccessPolicyViewDto] })
  async history(
    @Req() req: AuthenticatedRequest,
    @Param('family', FAMILY) family: AccessFamily,
    @Query() query: LmsHistoryQueryDto,
  ): Promise<LmsAccessPolicyViewDto[]> {
    const actor = await this.actor(req, query.schoolId);
    return this.reads.policies(actor, family, query);
  }

  @Get('versions/:version')
  @SkipRoles()
  @ApiOperation({ summary: 'One exact access policy version' })
  @ProjectedResponse(LmsAccessPolicyViewDto)
  async version(
    @Req() req: AuthenticatedRequest,
    @Param('family', FAMILY) family: AccessFamily,
    @Param('version', ParseIntPipe) version: number,
    @Query() query: LmsSchoolQueryDto,
  ): Promise<LmsAccessPolicyViewDto> {
    const actor = await this.actor(req, query.schoolId);
    return this.reads.policy(actor, family, version);
  }

  private async actor(req: AuthenticatedRequest, schoolId: string) {
    const actor = await this.scope.resolve(req, schoolId);
    return {
      tenantId: actor.tenantId,
      organizationId: schoolId,
      userId: actor.personId,
    };
  }
}
