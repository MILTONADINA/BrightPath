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
import { InstitutionRulesCertificationService } from './institution-rules-certification.service';
import { InstitutionRulesCurriculumService } from './institution-rules-curriculum.service';
import {
  InstitutionRulesRequest,
  requireIdempotencyKey,
  rulesContextOf,
} from './institution-rules-scope.helper';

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
  @ApiOperation({
    summary:
      'Bind certification to the exact regulator authority and vocabulary versions with a composition rule as data',
  })
  @ApiParam({ name: 'id', format: 'uuid', description: 'TVET programme id' })
  @ApiHeader({ name: 'Idempotency-Key', required: true })
  @ApiCreatedResponse({ type: InstitutionRulesCertificationVersionResponseDto })
  @ApiConflictResponse({ description: 'INSTITUTION.RULE_VERSION.CONFLICT or INSTITUTION.RULE_INTENT.CONFLICT' })
  @ApiUnprocessableEntityResponse({
    description:
      'INSTITUTION.AUTHORITY.REQUIRED, INSTITUTION.RULE.INCOMPLETE or INSTITUTION.RULE.INVALID',
  })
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
  @ApiOperation({ summary: 'Certification rule version history (keyset, limit <= 100)' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({ type: InstitutionRulesCertificationPageDto })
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
  @ApiOperation({
    summary: 'Append a duration/credit/grading/practical/attachment curriculum rule version',
  })
  @ApiParam({ name: 'id', format: 'uuid', description: 'University programme id' })
  @ApiHeader({ name: 'Idempotency-Key', required: true })
  @ApiCreatedResponse({ type: InstitutionRulesCurriculumVersionResponseDto })
  @ApiConflictResponse({ description: 'INSTITUTION.RULE_VERSION.CONFLICT or INSTITUTION.RULE_INTENT.CONFLICT' })
  @ApiUnprocessableEntityResponse({
    description: 'INSTITUTION.RULE.INCOMPLETE (names the missing element) or INSTITUTION.RULE.INVALID',
  })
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
  @ApiOperation({ summary: 'Curriculum rule version history (keyset, limit <= 100)' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiOkResponse({ type: InstitutionRulesCurriculumPageDto })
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
