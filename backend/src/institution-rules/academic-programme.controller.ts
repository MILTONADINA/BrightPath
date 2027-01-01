import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiConflictResponse,
  ApiForbiddenResponse,
  ApiHeader,
  ApiNotFoundResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { AdmitsSchoolGrant } from '../auth/role-grants/school-grant-door.helper';
import { ReplayedThrough } from '../common/interceptors/idempotency.interceptor';
import {
  idempotencyKey,
  programmeReplayView,
  runProgrammeWrite,
} from './academic-programme-authority.helper';
import { ProjectedResponse } from '../common/validation/response-projection';
import { PrismaService } from '../prisma/prisma.service';
import {
  AcademicProgrammeSchoolDto,
  DraftAcademicProgrammeDto,
  ListAcademicProgrammeDto,
} from './dto/academic-programme.dto';
import {
  AcademicProgrammeDraftPageDto,
  AcademicProgrammeDraftResponseDto,
  AcademicProgrammePageDto,
  AcademicProgrammeVersionResponseDto,
} from './dto/academic-programme-response.dto';
import {
  listProgrammeDrafts,
  listProgrammes,
} from './academic-programme-read.helper';
import { AcademicProgrammeService } from './academic-programme.service';
import * as docs from './academic-programme.swagger';
import {
  InstitutionRulesCapabilityGuard,
  AdmitsProgrammeApprover,
  RequireInstitutionRulesCapability,
} from './institution-rules-capability.guard';
import {
  InstitutionRulesRequest,
  rulesContextOf,
} from './institution-rules-scope.helper';

/** STRUCT-PROG-001..003: the lifecycle of the academic_programs record. */
@ApiTags('Academic programmes')
@ApiBearerAuth('supabase-jwt')
@Controller('university/programmes')
@UseGuards(SupabaseGuard)
export class AcademicProgrammeController {
  constructor(
    private readonly svc: AcademicProgrammeService,
    private readonly prisma: PrismaService,
  ) {}

  @Post('drafts')
  @UseGuards(RolesGuard)
  @AdmitsSchoolGrant('academic.programme.draft')
  @ReplayedThrough(programmeReplayView('academic.programme.draft'))
  @ApiOperation({ summary: 'Draft a version of an academic programme' })
  @ApiHeader({ name: 'Idempotency-Key', required: true })
  @ProjectedResponse(AcademicProgrammeDraftResponseDto, { created: true })
  @ApiNotFoundResponse(docs.DRAFT_NOT_FOUND)
  @ApiConflictResponse(docs.DRAFT_CONFLICT)
  draft(@Req() req: RoleScopedRequest, @Body() dto: DraftAcademicProgrammeDto) {
    const key = idempotencyKey(req);
    return runProgrammeWrite(
      this.prisma,
      req,
      dto.organization_id,
      'academic.programme.draft',
      (actor, live) => this.svc.draft(actor, dto, key, live),
    );
  }

  // STRUCT-PROG-006: the stored grant admits; the school's named approver,
  // checked in the service, is also required.
  @Post('drafts/:draftId/publish')
  @UseGuards(RolesGuard)
  @AdmitsSchoolGrant('academic.programme.publish')
  @ReplayedThrough(programmeReplayView('academic.programme.publish'))
  @ApiOperation({ summary: 'Publish a draft as the school-named approver' })
  @ApiParam({ name: 'draftId', format: 'uuid' })
  @ApiHeader({ name: 'Idempotency-Key', required: true })
  @ProjectedResponse(AcademicProgrammeVersionResponseDto, { created: true })
  @ApiForbiddenResponse(docs.PUBLISH_FORBIDDEN)
  @ApiConflictResponse(docs.PUBLISH_CONFLICT)
  publish(
    @Req() req: RoleScopedRequest,
    @Param('draftId', ParseUUIDPipe) draftId: string,
    @Body() dto: AcademicProgrammeSchoolDto,
  ) {
    const key = idempotencyKey(req);
    return runProgrammeWrite(
      this.prisma,
      req,
      dto.organization_id,
      'academic.programme.publish',
      (actor, live) => this.svc.publish(actor, draftId, dto, key, live),
    );
  }

  @Get('drafts')
  @UseGuards(InstitutionRulesCapabilityGuard)
  @AdmitsProgrammeApprover()
  @RequireInstitutionRulesCapability('university.curriculum_rule.read')
  @ApiOperation({ summary: 'List a school programme drafts' })
  @ProjectedResponse(AcademicProgrammeDraftPageDto, docs.PAGE)
  drafts(
    @Req() req: InstitutionRulesRequest,
    @Query() query: ListAcademicProgrammeDto,
  ) {
    const scope = rulesContextOf(req, query.organization_id);
    return listProgrammeDrafts(this.prisma, scope, query);
  }

  @Get()
  @UseGuards(InstitutionRulesCapabilityGuard)
  @AdmitsProgrammeApprover()
  @RequireInstitutionRulesCapability('university.curriculum_rule.read')
  @ApiOperation({ summary: 'List a school programmes as they are in force' })
  @ProjectedResponse(AcademicProgrammePageDto, docs.PAGE)
  list(
    @Req() req: InstitutionRulesRequest,
    @Query() query: ListAcademicProgrammeDto,
  ) {
    const scope = rulesContextOf(req, query.organization_id);
    return listProgrammes(this.prisma, scope, query);
  }
}
