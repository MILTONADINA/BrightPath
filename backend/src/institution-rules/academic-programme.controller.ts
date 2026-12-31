import {
  BadRequestException,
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
import { RolesGuard } from '../auth/roles.guard';
import { SkipRoles } from '../auth/skip-roles.decorator';
import { requireActorId } from '../common/require-actor-id';
import { requireTenantId } from '../common/require-tenant-id';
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
  requireIdempotencyKey,
  rulesContextOf,
} from './institution-rules-scope.helper';

function idempotencyKey(req: InstitutionRulesRequest): string {
  const key = requireIdempotencyKey(req);
  if (key.length > 128) {
    throw new BadRequestException('Idempotency-Key is at most 128 characters');
  }
  return key;
}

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
  @UseGuards(InstitutionRulesCapabilityGuard)
  @RequireInstitutionRulesCapability('university.curriculum_rule.version')
  @ApiOperation({ summary: 'Draft a version of an academic programme' })
  @ApiHeader({ name: 'Idempotency-Key', required: true })
  @ProjectedResponse(AcademicProgrammeDraftResponseDto, { created: true })
  @ApiNotFoundResponse(docs.DRAFT_NOT_FOUND)
  @ApiConflictResponse(docs.DRAFT_CONFLICT)
  draft(
    @Req() req: InstitutionRulesRequest,
    @Body() dto: DraftAcademicProgrammeDto,
  ) {
    const key = idempotencyKey(req);
    const actor = rulesContextOf(req, dto.organization_id);
    return this.svc.draft(actor, dto, key);
  }

  // Authority is the school's named approver, checked in the service; a role
  // or capability neither grants nor is required (STRUCT-PROG-002).
  @Post('drafts/:draftId/publish')
  @UseGuards(RolesGuard)
  @SkipRoles()
  @ApiOperation({ summary: 'Publish a draft as the school-named approver' })
  @ApiParam({ name: 'draftId', format: 'uuid' })
  @ApiHeader({ name: 'Idempotency-Key', required: true })
  @ProjectedResponse(AcademicProgrammeVersionResponseDto, { created: true })
  @ApiForbiddenResponse(docs.PUBLISH_FORBIDDEN)
  @ApiConflictResponse(docs.PUBLISH_CONFLICT)
  publish(
    @Req() req: InstitutionRulesRequest,
    @Param('draftId', ParseUUIDPipe) draftId: string,
    @Body() dto: AcademicProgrammeSchoolDto,
  ) {
    const key = idempotencyKey(req);
    const actor = {
      userId: requireActorId(req.user?.sub),
      tenantId: requireTenantId(req.user?.tenant_id),
    };
    return this.svc.publish(actor, draftId, dto, key);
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
