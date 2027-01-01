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
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiHeader,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiUnprocessableEntityResponse,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { InstitutionRulesListQueryDto } from './dto/institution-rules-common.dto';
import { InstitutionRulesCertificationVersionDto } from './dto/institution-rules-tvet.dto';
import { InstitutionRulesCurriculumVersionDto } from './dto/institution-rules-curriculum.dto';
import {
  InstitutionRulesCertificationPageDto,
  InstitutionRulesCertificationVersionResponseDto,
  InstitutionRulesCurriculumPageDto,
  InstitutionRulesCurriculumVersionResponseDto,
} from './dto/institution-rules-responses.dto';
import {
  InstitutionRulesCapabilityGuard,
  RequireInstitutionRulesCapability,
} from './institution-rules-capability.guard';
import { ProjectedResponse } from '../common/validation/response-projection';
import { SingleWriterVersionRefusedGuard } from './institution-rules-single-writer.guard';
import { InstitutionRulesCertificationService } from './institution-rules-certification.service';
import { InstitutionRulesCurriculumService } from './institution-rules-curriculum.service';
import {
  InstitutionRulesRequest,
  requireIdempotencyKey,
  rulesContextOf,
} from './institution-rules-scope.helper';
import * as docs from './institution-rules-programmes.swagger';

/** Feature 62 FR-007 certification rule versions and FR-008 curriculum rule versions. */
@ApiTags('Institution rules (programmes)')
@ApiForbiddenResponse({ description: 'INSTITUTION.RULES_CAPABILITY.REQUIRED' })
@ApiNotFoundResponse({ description: 'Leaf or programme not in scope' })
@ApiBearerAuth('supabase-jwt')
@Controller()
@UseGuards(SupabaseGuard, InstitutionRulesCapabilityGuard)
export class InstitutionRulesProgrammesController {
  constructor(
    private readonly certification: InstitutionRulesCertificationService,
    private readonly curriculum: InstitutionRulesCurriculumService,
  ) {}

  @Post('tvet/programmes/:id/certification-rule-versions')
  @RequireInstitutionRulesCapability('tvet.certification_rule.version')
  @UseGuards(SingleWriterVersionRefusedGuard)
  @ApiOperation(docs.APPEND_CERTIFICATION_OP)
  @ApiParam(docs.APPEND_CERTIFICATION_PARAM)
  @ApiHeader({ name: 'Idempotency-Key', required: true })
  @ApiCreatedResponse(docs.APPEND_CERTIFICATION_CREATED)
  @ApiConflictResponse(docs.APPEND_CERTIFICATION_CONFLICT)
  @ApiUnprocessableEntityResponse(docs.APPEND_CERTIFICATION_UNPROCESSABLE)
  appendCertification(
    @Req() req: InstitutionRulesRequest,
    @Param('id', new ParseUUIDPipe()) programmeId: string,
    @Body() dto: InstitutionRulesCertificationVersionDto,
  ): Promise<InstitutionRulesCertificationVersionResponseDto> {
    requireIdempotencyKey(req);
    return this.certification.appendVersion(
      rulesContextOf(req, dto.organization_id),
      programmeId,
      dto,
    );
  }

  @Get('tvet/programmes/:id/certification-rule-versions')
  @RequireInstitutionRulesCapability('tvet.certification_rule.read')
  @ApiOperation(docs.LIST_CERTIFICATION_OP)
  @ApiParam(docs.LIST_CERTIFICATION_PARAM)
  @ProjectedResponse(InstitutionRulesCertificationPageDto)
  listCertification(
    @Req() req: InstitutionRulesRequest,
    @Param('id', new ParseUUIDPipe()) programmeId: string,
    @Query() query: InstitutionRulesListQueryDto,
  ): Promise<InstitutionRulesCertificationPageDto> {
    return this.certification.listForProgramme(
      rulesContextOf(req, query.organization_id),
      programmeId,
      query,
    );
  }

  @Post('university/programmes/:id/curriculum-rule-versions')
  @RequireInstitutionRulesCapability('university.curriculum_rule.version')
  @ApiOperation(docs.APPEND_CURRICULUM_OP)
  @ApiParam(docs.APPEND_CURRICULUM_PARAM)
  @ApiHeader({ name: 'Idempotency-Key', required: true })
  @ApiCreatedResponse(docs.APPEND_CURRICULUM_CREATED)
  @ApiConflictResponse(docs.APPEND_CURRICULUM_CONFLICT)
  @ApiUnprocessableEntityResponse(docs.APPEND_CURRICULUM_UNPROCESSABLE)
  appendCurriculum(
    @Req() req: InstitutionRulesRequest,
    @Param('id', new ParseUUIDPipe()) programmeId: string,
    @Body() dto: InstitutionRulesCurriculumVersionDto,
  ): Promise<InstitutionRulesCurriculumVersionResponseDto> {
    requireIdempotencyKey(req);
    return this.curriculum.appendVersion(
      rulesContextOf(req, dto.organization_id),
      programmeId,
      dto,
    );
  }

  @Get('university/programmes/:id/curriculum-rule-versions')
  @RequireInstitutionRulesCapability('university.curriculum_rule.read')
  @ApiOperation(docs.LIST_CURRICULUM_OP)
  @ApiParam(docs.LIST_CURRICULUM_PARAM)
  @ApiOkResponse(docs.LIST_CURRICULUM_OK)
  listCurriculum(
    @Req() req: InstitutionRulesRequest,
    @Param('id', new ParseUUIDPipe()) programmeId: string,
    @Query() query: InstitutionRulesListQueryDto,
  ): Promise<InstitutionRulesCurriculumPageDto> {
    return this.curriculum.listForProgramme(
      rulesContextOf(req, query.organization_id),
      programmeId,
      query,
    );
  }
}
